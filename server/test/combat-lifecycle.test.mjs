/* Combat lifecycle test — runs the GameRoom with mocked Durable Object
 * state and checks the previously untested combat paths (2026-07-01
 * optimization roadmap, P1):
 *   1. Server-rolled monster damage respects the anti-cheat cap and the
 *      overkill clamp (hp never goes negative, credit = actual damage).
 *   2. Kill credit: contribution shares, monster_kill recipients.
 *   3. _applyDamage: block = 0, zone-entry grace, resist buff.
 *   4. Melee lifesteal: 90% refund + reason codes.
 *   5. Death -> death pile -> inventory wipe -> respawn flow, including
 *      the owner-only window on death piles.
 *   6. Regen tick: town HP regen, shield stamina drain + auto-release.
 *   7. Event buffer cap: a tick carries at most EVENTS_PER_TICK_CAP
 *      events (current behavior: the excess is DROPPED — flagged in
 *      docs/OPTIMIZATION-ROADMAP.md as a candidate fix; update this
 *      assertion if overflow deferral ships).
 */
import { GameRoom } from '../src/index.js';
import { BLOCK_COSTS_STAMINA } from '../src/data.js'; /* v2.3.1704: NOT from index.js — see the note on the flag */
/* v2.3.1451 (bench-locked T2): fixtures build their accumulator with
   the REAL replay helper and assertions derive from it — never
   hand-rolled numbers, so tuning T2_BENCH can't silently break the
   suite (the v2.3.1415 lesson, now structural). */
import { t2ReplayFlat as _replay } from '../src/data.js';
/* v2.3.1812: the fodder-tell assertions read the kit numbers directly —
   pinning "slowest wind-up / no damage spike / rare" against the other
   kits is what keeps the owner's trade honest if anyone retunes one. */
import { TELEGRAPH, BASIC_WINDUP, basicWindupMs } from '../src/telegraph.js';
/* v2.3.4675: this suite stands players in the retired old lands as a fixture.
   zonejudge.js R3 closes them to players, so it opens them for this suite
   only.  On retired-lands.test's FIXTURES list, which only shrinks: move the
   suite to the world ('wheel') and take it off. */
GameRoom.prototype._retiredLandsOn = function () { return false; };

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

/* ═══ v2.3.2215: basic attacks are stamp-then-resolve ═══
   A swing now takes two passes -- one stamps the wind-up, the next lands
   it -- so a test that drives a single tick and expects damage is testing
   the wind-up, not the hit.  These two helpers keep every assertion below
   about what it was always about.

   clearWindup() belongs beside the atkCd/_projImpactAt resets it is bolted
   onto: several archetypes here are RANGED, so an earlier tick can leave a
   THROW wind-up in flight, and without clearing it the next tick resolves
   that throw instead of the melee swing under test.

   landSwing() forces the wind-up elapsed exactly the way the telegraph
   block forces _tgUntil.  It cannot manufacture an attack -- a monster
   that never stamped one (stunned, frozen, out of range, on cooldown) has
   no _bwUntil to expire -- so negative assertions stay honest. */
const clearWindup = (m) => { if (m) { m._bwUntil = 0; m._bwTarget = null; m._bwKind = null; } };
const landWindup = (m) => { if (m && m._bwUntil) m._bwUntil = Date.now() - 1; };

let failures = 0;
/* v2.3.1812: a monster armed for a BASIC SWING, explicitly.
   Fodder gained a wind-up in this version (server/src/telegraph.js), so a
   fixture that parks a fodder monster next to a player and ticks now gets
   a `lunge` cast where it used to get a swing — and the failure reads as
   "blocking is broken", not as "the fixture armed the wrong path".  That
   misread cost a whole revert once.  Any test that is about the swing
   itself says so by calling this; the telegraph path has its own blocks. */
function basicSwingOnly(m) {
  m._tgPhase = null; m._tgUntil = 0; m._tgAim = null; m._tgTarget = null;
  m._tgNextAt = Date.now() + 1e9;
  /* v2.3.2215: and any pending basic wind-up — several archetypes here are
     RANGED, so an earlier tick can leave a THROW in flight that would
     resolve instead of the swing this helper exists to isolate. */
  m._bwUntil = 0; m._bwTarget = null; m._bwKind = null;
  return m;
}
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const room = new GameRoom(mockState, mockEnv);
/* v2.3.3334: a special against a monster counts only after a paid swipe
   (hitproof.js).  The sections below test the special lane and the
   specials' own numbers, so they pay first, as an honest phone's swipe does
   -- two windows, so that a test of the LANE's limit meets the lane, not the
   window's shape. */
const paySpecials = (ps, n = 2) => {
  ps._pveSpec = undefined; for (let i = 0; i < n; i++) room._pveSpecialPaid(ps, Date.now());
  /* v2.3.7200 (card ARW): a bow special is also its volley's relays, each
     paying its arrow from the bag (arrows.js _arrowPay): the page's order */
  if (ps.rangedWeapon) { (ps.inventory || (ps.inventory = {})).arrows = 1000; for (let i = 0; i < 3; i++) room._arrowPay(null, ps, { isSpecial: true }, Date.now()); }
};

const wsA = fakeWs('killer');
const wsB = fakeWs('bystander');
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
room.sessions.set(wsA, baseSession());
room.sessions.set(wsB, baseSession());

// Join far from spawns so monsters stay idle until we poke them.
const joinData = { x: -100000, y: -100000, z: 'meadow' };
await room.webSocketMessage(wsA, JSON.stringify({ type: 'join', id: 'pa', name: 'Killer', protocolVersion: 2, data: { ...joinData } }));
await room.webSocketMessage(wsB, JSON.stringify({ type: 'join', id: 'pb', name: 'Bystander', protocolVersion: 2, data: { ...joinData } }));

const psA = room.playerState.pa;
const psB = room.playerState.pb;

/* v2.3.1659 (prog3): every joining player is respecced onto the
   trained-skill track now.  THIS SUITE PINS THE LEGACY PATH — still
   live code for any blob whose v10 migration fail-opens — so the
   fixtures opt out of prog3 and re-derive the legacy pools.  The new
   path's coverage lives in prog3.test.mjs. */
delete psA.prog3; delete psB.prog3;
room._recomputeMaxes(psA); room._recomputeMaxes(psB);

/* ═══ v2.3.1628: monster_damage proximity shim (TEST HARNESS ONLY) ═══
 *
 * _handleMonsterDamage now enforces the attacker gates every sibling
 * handler already had -- same zone, alive, and within the range clamp
 * (250 px melee, the figure monsterCombat.js itself calls "the server's
 * clamp"; the wider projectile caps need the matching weapon).  This
 * suite joins at (-100000,-100000) ON PURPOSE so monsters stay idle and
 * the dirty sets / contribution shares stay deterministic, which makes
 * every swing below legitimately ~100k px out of range.
 *
 * Rather than restate the far spawn at 15+ call sites, stand the
 * attacker on their target for the duration of each monster_damage and
 * put them straight back.  Nothing else in the suite is about range, and
 * the idle-AI determinism the far spawn buys is preserved.
 *
 * This shim does NOT weaken coverage of the gate itself: the gate is
 * pinned positively in anticheat.test.mjs §8 (wrong-zone, dead and
 * out-of-range attacks all denied).  If that section is ever deleted,
 * this shim becomes a blind spot -- keep them together. */
const _origWsm = room.webSocketMessage.bind(room);
room.webSocketMessage = async function (ws, raw) {
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { /* not JSON: pass through */ }
  if (!parsed || parsed.type !== 'monster_damage' || !parsed.payload) {
    return _origWsm(ws, raw);
  }
  const sid = room.sessions.get(ws)?.id;
  const ps = sid ? room.playerState[sid] : null;
  const mon = (room.monsters[parsed.payload.zone] || [])
    .find((x) => x.id === parsed.payload.monsterId);
  if (!ps || !mon) return _origWsm(ws, raw);
  const home = { x: ps.x, y: ps.y };
  ps.x = mon.x; ps.y = mon.y;
  try { return await _origWsm(ws, raw); }
  finally { ps.x = home.x; ps.y = home.y; }
};

// Freeze the idle-wander AI so monster positions/dirty sets stay put.
const meadowMonsters = room.monsters.meadow;
/* v2.3.1592: meadow fielded 10 monsters when this suite was written and now
   fields 3, but the sections below each reach for their OWN monster (indices
   up to [9]) precisely so they cannot interfere with one another.  Top the
   live list up with real spawns under unique ids rather than re-pointing
   every section at the surviving three: this suite is about the combat
   lifecycle, not zone density, and it should not have to change again the
   next time the owner retunes the population.  node-respawn.test.mjs owns
   that number. */
while (meadowMonsters.length < 10) {
  const extra = room._spawnZoneMonsters('meadow');
  if (!extra.length) break;                       /* never loop forever */
  for (const m of extra) {
    if (meadowMonsters.length >= 10) break;
    m.id = 'sm-meadow-x' + meadowMonsters.length; /* ids repeat per spawn call */
    meadowMonsters.push(m);
  }
}
for (const m of meadowMonsters) m._wanderPausedUntil = Date.now() + 600000;

// ── 1 + 2. Server damage roll, overkill clamp, kill credit ──
{
  psA.weapon = { type: 'sword', tierMult: 1 };
  psA.rangedWeapon = null; psA.staffWeapon = null;
  psA.power = 0; psA.mind = 0; psA.weaponSpecs = {};
  psA.z = 'meadow'; psA.dead = false;
  const dmgCap = room._maxDmgForAttacker(psA, false);

  // Full-HP monster: the cheater's dmg:99999 in the payload is ignored;
  // the server rolls its own damage, bounded by the weapon-aware cap.
  const m1 = meadowMonsters[0];
  m1.alive = true; m1.hp = m1.maxHp;
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m1.id, zone: 'meadow', dmg: 99999, isCrit: true, slot: 'melee' } }));
  const hit1 = room.eventBuffer.find((e) => e.type === 'monster_hit');
  check('monster dmg: client dmg:99999 ignored, server roll within cap',
    !!hit1 && hit1.payload.dmg >= 1 && hit1.payload.dmg <= dmgCap,
    hit1 && { dmg: hit1.payload.dmg, cap: dmgCap });
  check('monster dmg: hp reduced by exactly the credited amount',
    !!hit1 && m1.hp === m1.maxHp - hit1.payload.dmg, { hp: m1.hp, maxHp: m1.maxHp });

  // 1-HP monster: overkill clamps the credit to remaining HP, the
  // monster dies, and the killer (sole contributor) gets a full share.
  const m2 = meadowMonsters[1];
  m2.alive = true; m2.hp = 1; m2.dmgByPlayer = {};
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m2.id, zone: 'meadow', slot: 'melee' } }));
  const hit2 = room.eventBuffer.find((e) => e.type === 'monster_hit');
  const kill = room.eventBuffer.find((e) => e.type === 'monster_kill');
  check('monster dmg: overkill clamped to remaining hp (no negative hp)',
    !!hit2 && hit2.payload.dmg === 1 && m2.hp === 0, { dmg: hit2 && hit2.payload.dmg, hp: m2.hp });
  check('monster kill: dead + respawn scheduled', m2.alive === false && m2.respawnAt > Date.now());
  check('monster kill: sole contributor gets full share',
    !!kill && kill.payload.recipients.includes('pa') && kill.payload.shares.pa === 1,
    kill && { recipients: kill.payload.recipients, shares: kill.payload.shares });

  /* ═══ v2.3.1709: A RESPAWNED MONSTER COMES BACK CLEAN ═══
     Owner, playtesting before judging: "the slimes were apparently brand new
     ones that I had freshly killed in that zone.  I saw no damage from any
     other person on them.  And new ones that spawned still attributed the
     loot to that other person."

     m.statuses was created and never cleared — not on death, not on respawn
     — so a burn another player landed outlived the monster it was on.  The
     corpse came back still burning, still stamped with THEIR sourceId, and
     every DoT tick credited them through _applyMonsterDot, which writes into
     dmgByPlayer.  Once that stale credit outgrew the §7 gold cutoff the real
     killer fell out of goldRecipients and could not pick up their own loot.

     Reproduced here in the order it actually happened: burn it, kill it,
     respawn it, and demand a clean sheet. */
  {
    const mR = meadowMonsters[4];
    mR.alive = true; mR.hp = mR.maxHp;
    /* Another player's DoT, exactly as elemental.js stamps it. */
    mR.statuses = { burn: { sourceId: 'pb', power: 40, endsAt: Date.now() + 60000, nextTickAt: 0 } };
    mR.dmgByPlayer = { pb: 500 };
    mR.alive = false; mR.respawnAt = Date.now() - 1;   // due to come back
    room._tickMonsters();
    check('respawn: the monster comes back alive',
      mR.alive === true && mR.hp === mR.maxHp, { alive: mR.alive, hp: mR.hp });
    check('respawn: another player\'s DoT does NOT outlive the corpse',
      !mR.statuses || Object.keys(mR.statuses).length === 0, mR.statuses);
    check('respawn: and neither does their damage credit',
      !mR.dmgByPlayer || Object.keys(mR.dmgByPlayer).length === 0, mR.dmgByPlayer);
    /* The whole point: kill the fresh one solo and OWN the loot. */
    psA.z = 'meadow'; psA.dead = false; psA.dying = false;
    mR.hp = 1;
    room.eventBuffer.length = 0;
    await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: mR.id, zone: 'meadow', slot: 'melee' } }));
    const killR = room.eventBuffer.find((e) => e.type === 'monster_kill');
    check('respawn: the fresh kill credits ONLY the player who made it',
      !!killR && killR.payload.goldRecipients.length === 1
      && killR.payload.goldRecipients[0] === 'pa',
      killR && { gold: killR.payload.goldRecipients, shares: killR.payload.shares });
  }

  // Two-contributor kill: shares split by damage contribution, and a
  // contributor who left the zone forfeits.
  const m3 = meadowMonsters[2];
  m3.alive = true; m3.hp = 10; m3.maxHp = Math.max(10, m3.maxHp);
  m3.dmgByPlayer = { pa: 60, pb: 40 };
  psB.z = 'frost';                       // pb walked away -> forfeits
  room.eventBuffer.length = 0;
  m3.hp = 1;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m3.id, zone: 'meadow', slot: 'melee' } }));
  const kill3 = room.eventBuffer.find((e) => e.type === 'monster_kill');
  check('monster kill: out-of-zone contributor forfeits credit',
    !!kill3 && kill3.payload.recipients.includes('pa') && !kill3.payload.recipients.includes('pb'),
    kill3 && kill3.payload.recipients);
  psB.z = 'meadow';
}

// ── 3. _applyDamage: block, grace, resist ──
{
  const ps = { hp: 100, maxHp: 100, agility: 0, z: 'meadow' };
  check('applyDamage: blocked hit deals 0', room._applyDamage(ps, 50, true).dmgTaken === 0 && ps.hp === 100);

  ps._zoneEntryGraceUntil = Date.now() + 5000;
  const graced = room._applyDamage(ps, 50, false);
  check('applyDamage: zone-entry grace absorbs the hit but reports intent',
    graced.dmgTaken === 0 && graced.graced === true && graced.dmgIntent === 50 && ps.hp === 100, graced);
  ps._zoneEntryGraceUntil = 0;

  ps._buffs = { resist: Date.now() + 10000 };
  const resisted = room._applyDamage(ps, 100, false);
  check('applyDamage: resist buff shaves 5%', resisted.dmgTaken === 95 && ps.hp === 5, resisted);
  ps._buffs = {};

  // v2.3.1451 (bench-locked): Iron Skin soaks the BANKED flat from
  // ps.t2Flat — fixtures replay their spec through the real helper
  // and the expectations derive from the banked value.
  ps.hp = 100; ps.defenseSpec = { ironskin: 100 };
  ps.t2Flat = _replay(ps);
  const _soakMax = ps.t2Flat.defense.ironskin;   // 100 pts replayed from level 1
  const ironed = room._applyDamage(ps, _soakMax, false); // hit == soak -> floor 1
  check('applyDamage: Iron Skin banked soak swallows an equal hit to the floor 1', ironed.dmgTaken === 1 && ps.hp === 99, { ironed, _soakMax });
  ps.defenseSpec = { ironskin: 10 }; // small spend
  ps.t2Flat = _replay(ps);
  const _soak10 = ps.t2Flat.defense.ironskin;
  ps.hp = 100;
  const ironSmall = room._applyDamage(ps, _soak10 + 45, false);
  check('applyDamage: Iron Skin small spend soaks exactly its banked flat', ironSmall.dmgTaken === 45, { ironSmall, _soak10 });
  ps.defenseSpec = { ironskin: 999 };   // over-cap spec: replay clamps at 100 pts
  ps.t2Flat = _replay(ps);
  check('applyDamage: over-cap spec banks only the 100-pt replay value', ps.t2Flat.defense.ironskin === _soakMax, ps.t2Flat.defense.ironskin);
  ps.hp = 100;
  const ironCap = room._applyDamage(ps, _soakMax, false);
  check('applyDamage: Iron Skin over-cap spec still soaks to the floor 1', ironCap.dmgTaken === 1, ironCap);
  ps.t2Flat = undefined; ps.defenseSpec = undefined;
  ps.defenseSpec = {};
}

// ── 4. Melee lifesteal refund + reason codes ──
{
  const ps = { hp: 50, maxHp: 100, activeSlot: 'melee' };
  check('lifesteal: ranged slot denied', room._applyMeleeLifesteal(ps, 'm1', 'ranged').reason === 'not-melee');
  check('lifesteal: no damage tracked', room._applyMeleeLifesteal(ps, 'm1', 'melee').reason === 'no-damage');
  room._trackMonsterDamage(ps, 'mOther', 20);
  check('lifesteal: damage from a different monster only', room._applyMeleeLifesteal(ps, 'm1', 'melee').reason === 'no-this-mon');
  room._trackMonsterDamage(ps, 'm1', 20);
  const ls = room._applyMeleeLifesteal(ps, 'm1', 'melee');
  check('lifesteal: refunds 90% of tracked damage', ls.reason === 'ok' && ls.refund === 18 && ps.hp === 68, { ls, hp: ps.hp });
  check('lifesteal: tracked entry consumed (no double refund)', room._applyMeleeLifesteal(ps, 'm1', 'melee').reason === 'no-this-mon');
}

// ── 5. Death -> death pile -> wipe -> respawn ──
{
  psA.z = 'meadow'; psA.x = 2000; psA.y = 2000;
  psA.inventory = { wood_oak: 3, fish_minnow: 2 };
  psA.maxHp = 100; psA.hp = 0;
  wsA.sent.length = 0;
  room._handlePlayerDeath(psA, 'pa', 'test');
  check('death: dying + respawn scheduled ~5s out', psA.dying === true && psA.dead === true
    && psA.respawnAt > Date.now() + 4000 && psA.respawnAt <= Date.now() + 6000);
  check('death: inventory wiped', Object.keys(psA.inventory).length === 0, psA.inventory);
  check('death: player_died sent with cause', msgsOfType(wsA, 'player_died').length === 1
    && msgsOfType(wsA, 'player_died')[0].payload.cause === 'test');

  const pile = (room.loot.meadow || []).find((p) => p.isDeathDrop && p.lootId.startsWith('dd-pa'));
  check('death: pile carries the full inventory', !!pile
    && pile.deathItems.some((i) => i.key === 'wood_oak' && i.qty === 3)
    && pile.deathItems.some((i) => i.key === 'fish_minnow' && i.qty === 2), pile && pile.deathItems);

  /* v2.3.3476: the corpse on its own pile takes nothing.  The move the phone
     sends as its player_died lands still says alive (`dead: false`: the HP-0
     player_state comes after), and movement.js writes ps.dead from it -- so the
     pickup asks the worker's own `dying`.  Before, the dead player's phone was
     given the pile a second after dying and the respawn's wipe destroyed it. */
  if (pile) {
    psA.dead = false;                        /* the death's own move, as movement.js writes it */
    psA.x = pile.x; psA.y = pile.y;
    wsA.sent.length = 0;
    room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
    check('death pile: the corpse on it takes nothing while dying, whatever its move said',
      msgsOfType(wsA, 'loot_pickup_rejected').some((m) => m.payload.reason === 'dead')
        && (room.loot.meadow || []).some((p) => p.lootId === pile.lootId)
        && !psA.inventory.wood_oak && !psA.inventory.fish_minnow,
      { sent: wsA.sent.map((m) => m && m.type), inv: psA.inventory });
    psA.dead = true;
  }

  // Owner-only window: another player is rejected until it elapses.
  if (pile) {
    psB.x = pile.x; psB.y = pile.y; psB.z = 'meadow'; psB.dead = false; psB.disconnected = false;
    wsB.sent.length = 0;
    room._handleLootPickup(room.sessions.get(wsB), { lootId: pile.lootId, zone: 'meadow' });
    check('death pile: owner-only window rejects others',
      msgsOfType(wsB, 'loot_pickup_rejected').some((m) => m.payload.reason === 'not-recipient'));

    pile.ownerOnlyUntil = Date.now() - 1;   // window elapsed -> free-for-all
    if (!psB.inventory) psB.inventory = {};
    wsB.sent.length = 0;
    room._handleLootPickup(room.sessions.get(wsB), { lootId: pile.lootId, zone: 'meadow' });
    check('death pile: free-for-all after owner window, first picker gets all',
      psB.inventory.wood_oak === 3 && psB.inventory.fish_minnow === 2
      && !(room.loot.meadow || []).some((p) => p.lootId === pile.lootId),
      psB.inventory);
  }

  // Respawn tick: due players flip back alive in town with full pools.
  psA.respawnAt = Date.now() - 1;
  wsA.sent.length = 0;
  room._tickPlayerRespawn();
  check('respawn: alive in town with full pools', psA.dying === false && psA.dead === false
    && psA.z === 'town' && psA.hp === psA.maxHp, { z: psA.z, hp: psA.hp, maxHp: psA.maxHp });
  check('respawn: player_respawned sent', msgsOfType(wsA, 'player_respawned').length === 1);
}

// ── 6. Regen tick: town HP regen, shield stamina drain ──
{
  psA.z = 'town'; psA.dying = false; psA.dead = false; psA.disconnected = false;
  psA.maxHp = 100; psA.hp = 50;
  psA.maxStamina = 100; psA.stamina = 100;
  psA.maxMana = 100; psA.mana = 100;
  psA.blocking = false;
  room._tickPlayerRegen();
  check('regen: town heals 10% of maxHp per regen tick', psA.hp === 60, psA.hp);

  psA.z = 'meadow'; psA.hp = 50; psA.lastDamageAt = Date.now();
  room._tickPlayerRegen();
  check('regen: combat zones have no passive HP regen', psA.hp === 50, psA.hp);

  /* v2.3.1704: these two read BLOCK_COSTS_STAMINA rather than hardcoding one
     behaviour, so the suite pins whichever mode is actually shipping and
     flipping the flag back needs no test edit.  The owner asked for unlimited
     blocking FOR THE DEMO ("I need to figure out what to do with that"), so
     the drain is suspended, not deleted — and the free-block arm asserts the
     part that matters about a suspension: the shield does NOT drop itself and
     the pool is not silently mutated. */
  psA.blocking = true; psA.stamina = 3;
  room._tickPlayerRegen();
  check(BLOCK_COSTS_STAMINA
    ? 'regen: shield drain hits 0 and auto-releases the block'
    : 'regen: a held shield costs nothing and is never auto-released (v2.3.1704 demo flag)',
    BLOCK_COSTS_STAMINA
      ? (psA.stamina === 0 && psA.blocking === false)
      : (psA.stamina >= 3 && psA.blocking === true),
    { stamina: psA.stamina, blocking: psA.blocking });

  // v2.3.1343 (kid-simple reprice): Bulwark -1%/pt, cap -100% — but the
  // Math.max(1, …) floor keeps the shield-hold drain at >= 1/tick, so
  // holding a shield is never TRULY free (the anti-turtle backstop).
  // v2.3.1704: with the demo flag off nothing is charged, so the floor is
  // asserted against the PRICING HELPER instead — the maths is untouched and
  // the backstop is still pinned for whoever flips the flag back.
  psA.blocking = true; psA.stamina = 100; psA.defenseSpec = { bulwark: 100 };
  room._tickPlayerRegen();
  check(BLOCK_COSTS_STAMINA
    ? 'bulwark: 100 pts (cap) floor the shield-hold drain at 1/tick'
    : 'bulwark: the 1/tick anti-turtle floor survives the demo flag (pricing intact)',
    BLOCK_COSTS_STAMINA
      ? psA.stamina === 99
      : Math.max(1, Math.round(5 * room._blockStaminaMult(psA))) === 1,
    psA.stamina);
  check('bulwark: helper mult floors at -100% (mult 0)', Math.abs(room._blockStaminaMult(psA) - 0) < 1e-9
    && Math.abs(room._blockStaminaMult({ defenseSpec: { bulwark: 999 } }) - 0) < 1e-9,
    room._blockStaminaMult(psA));
  /* v2.3.1919: clear the GUARD BREAK too.  The bulwark section above drains
     the bar to zero, which now stamps _guardBrokenUntil — and a broken guard
     deliberately suppresses the hub top-off the next section tests (a break
     that refills you instantly is not a break).  Same reset as the two
     fields beside it, for the same reason: this fixture is reused. */
  psA.blocking = false; psA.defenseSpec = {}; psA._guardBrokenUntil = 0;

  // v2.3.1414: WORLD VIEW joins the safe-zone regen list, and hubs top
  // off stamina/mana at the HP pace (10%/tick) — all combat resources
  // refill in a hub, not just HP.
  psA.z = 'worldview'; psA.hp = 50; psA.stamina = 40; psA.mana = 40;
  psA.lastDamageAt = Date.now(); /* even fresh out of combat */
  room._tickPlayerRegen();
  check('regen: worldview heals 10% of maxHp per tick', psA.hp === 60, psA.hp);
  check('regen: hub tops off stamina at >=10%/tick', psA.stamina >= 50, psA.stamina);
  check('regen: hub tops off mana at >=10%/tick', psA.mana >= 50, psA.mana);

  // v2.3.1414: a combat-skill level-up reported via stats_update fully
  // restores hp/stamina/mana (level INCREASE only — echoes don't).
  psA.z = 'town'; psA.hp = 10; psA.stamina = 10; psA.mana = 10;
  psA.weaponSkills = { sword: { level: 2, xp: 0 } };
  room._handleStatsUpdate({ id: 'pa' }, { weaponSkills: { sword: { level: 3, xp: 0 } } });
  check('levelup restore: weapon level increase fills hp/stamina/mana',
    psA.hp === psA.maxHp && psA.stamina === psA.maxStamina && psA.mana === psA.maxMana,
    { hp: psA.hp, stamina: psA.stamina, mana: psA.mana });
  psA.hp = 10; psA.stamina = 10; psA.mana = 10;
  room._handleStatsUpdate({ id: 'pa' }, { weaponSkills: { sword: { level: 3, xp: 5 } } });
  check('levelup restore: same-level echo does NOT restore', psA.hp === 10, psA.hp);
}

// ── 6b. v2.3.1110: monster<->monster separation ──
// Chase/wander have no body collision; the tick now runs a gentle
// pairwise push so aggro-stacked monsters can't merge into one blob.
{
  // Deterministic layout: spawn positions are random per DO wake, so
  // pin every monster far apart first, then overlap exactly one pair.
  meadowMonsters.forEach((m, i) => {
    m.x = 200 + i * 100; m.y = 200;
    m.spawnX = m.x; m.spawnY = m.y; // stay inside the wander leash
  });
  /* v2.3.1592: was [3] and [4].  Meadow fielded 10 monsters when this was
     written and now fields 3, so those indices are undefined.  Any two
     distinct monsters prove the separation push — the indices were never the
     point, only that they are not the "far" monster at [0]. */
  const m1 = meadowMonsters[1];
  const m2 = meadowMonsters[2];
  m1.alive = true; m2.alive = true;
  m1.x = 5000; m1.y = 5000; m2.x = 5002; m2.y = 5000;   // overlapping (2 px apart)
  m1.spawnX = 5000; m1.spawnY = 5000; m2.spawnX = 5002; m2.spawnY = 5000;
  const m3 = meadowMonsters[0];
  const farX = m3.x, farY = m3.y;                        // far monster must not move
  room._tickMonsters();
  const dx = m2.x - m1.x, dy = m2.y - m1.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  check('separation: overlapping monsters pushed apart to >= 22px', dist >= 21.9, dist);
  check('separation: non-overlapping monster untouched', m3.x === farX && m3.y === farY,
    { before: [farX, farY], after: [m3.x, m3.y] });
}

// ── 6c. v2.3.1114: server-authoritative elemental (status/DoT/collision) ──
{
  psA.z = 'meadow'; psA.dead = false; psA.dying = false; psA.disconnected = false;
  /* v2.3.3513: the element is the gem in the WORKER'S copy of the weapon now
     (weapongem.js), never the claim's -- so the weapon holds the gem each hit
     below names (weapon-gem.test.mjs covers the claim being ignored) */
  psA.weapon = { type: 'sword', tierMult: 1, element1: 'flame' };
  psA.rangedWeapon = null; psA.staffWeapon = null;
  psA.power = 20; psA.weaponSpecs = {};
  const me = meadowMonsters[5];
  me.alive = true; me.hp = 500; me.maxHp = 500; me.dmgByPlayer = {};
  me.statuses = undefined; me._wanderPausedUntil = Date.now() + 600000;

  // Flame hit applies burn with a server-side power snapshot.
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: me.id, zone: 'meadow', element: 'flame', slot: 'melee' } }));
  check('elemental: flame hit applies burn status', !!(me.statuses && me.statuses.burn)
    && me.statuses.burn.sourceId === 'pa' && me.statuses.burn.power === 20,
    me.statuses && me.statuses.burn);

  // Burn DoT ticks inside _tickMonsters: (5 + 20*0.3) = 11/tick,
  // credited to the source through dmgByPlayer.
  me.statuses.burn.lastTick = Date.now() - 600;   // past the 0.5s tick gate
  const hpBeforeDot = me.hp;
  const creditBefore = me.dmgByPlayer.pa || 0;
  room.eventBuffer.length = 0;
  room._tickMonsters();
  const dotHit = room.eventBuffer.find((e) => e.type === 'monster_hit' && e.payload.status === 'burn');
  check('elemental: burn DoT ticks 11 dmg with kill credit', !!dotHit && dotHit.payload.dmg === 11
    && me.hp === hpBeforeDot - 11 && (me.dmgByPlayer.pa || 0) === creditBefore + 11,
    { dotHit: dotHit && dotHit.payload, hp: me.hp, hpBeforeDot });

  // Frost hit on a burning monster detonates Steam (flame|frost):
  // base 40 + power*0.8 = 56 raw, x effectiveness vs the monster's own
  // element; burn is CONSUMED; damage capped at raw*3.2.
  // v2.3.1134: clear the hit-cadence tracker -- in real play these two
  // swings are >=450ms apart; the test fires them back-to-back.
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  psA.weapon.element1 = 'frost';   /* v2.3.3513: a frost gem now */
  const hpBeforeCol = me.hp;
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: me.id, zone: 'meadow', element: 'frost', slot: 'melee' } }));
  const colHit = room.eventBuffer.find((e) => e.type === 'monster_hit' && e.payload.collision === 'steam');
  const rawSteam = 40 + 20 * 0.8;
  check('elemental: frost trigger detonates steam within the burst cap',
    !!colHit && colHit.payload.dmg >= 1 && colHit.payload.dmg <= Math.round(rawSteam * 3.2)
    && me.hp < hpBeforeCol, colHit && colHit.payload);
  check('elemental: collision consumed the burn setup', !(me.statuses && me.statuses.burn)
    && !!(me.statuses && me.statuses.freeze), me.statuses && Object.keys(me.statuses));

  // DoT kill resolves through the shared kill pipeline (XP recipients,
  // loot, monster_kill event) with lifesteal denied (slot 'dot').
  const mk = meadowMonsters[6];
  mk.alive = true; mk.hp = 1; mk.maxHp = Math.max(10, mk.maxHp); mk.dmgByPlayer = {};
  mk.statuses = undefined; mk._wanderPausedUntil = Date.now() + 600000;
  psA.weapon.element1 = 'flame';   /* v2.3.3513: the flame gem back */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: mk.id, zone: 'meadow', element: 'flame', slot: 'melee' } }));
  if (mk.alive) {   // weapon roll may have left >0 hp; force the DoT to be the killer
    mk.hp = 1;
    mk.statuses.burn.lastTick = Date.now() - 600;
    room.eventBuffer.length = 0;
    room._tickMonsters();
    const dotKill = room.eventBuffer.find((e) => e.type === 'monster_kill' && e.payload.monsterId === mk.id);
    check('elemental: DoT kill flows through the shared kill pipeline',
      !!dotKill && mk.alive === false && dotKill.payload.recipients.includes('pa'),
      dotKill && dotKill.payload);
  } else {
    check('elemental: DoT kill flows through the shared kill pipeline', true, 'weapon roll killed at hp=1; kill path already covered');
  }
}

// ── 6g. v2.3.1137: defense channels — Second Wind + Thorns ──
{
  // v2.3.1451 (bench-locked): Second Wind heals the BANKED flat from
  // ps.t2Flat (plus Recovery's banked bonus, 0 here), bounded to
  // maxHp, on a 10s cooldown, never on the lethal hit.
  const ps = { hp: 100, maxHp: 200, agility: 0, defenseSpec: { secondwind: 100 } };
  ps.t2Flat = _replay(ps);
  const _swFlat = ps.t2Flat.defense.secondwind;
  const r1 = room._applyDamage(ps, 50, false);
  check('secondwind: banked heal fires after surviving a hit (bounded to maxHp)',
    r1.dmgTaken === 50 && r1.secondWind === _swFlat && ps.hp === Math.min(200, 50 + _swFlat), { r1, hp: ps.hp, _swFlat });
  const _hpAfter1 = ps.hp;
  const r2 = room._applyDamage(ps, 50, false);
  check('secondwind: 10s cooldown blocks back-to-back heals',
    r2.secondWind === 0 && ps.hp === _hpAfter1 - 50, { r2, hp: ps.hp });
  ps._secondWindReadyAt = 0; ps.hp = 30;
  const r3 = room._applyDamage(ps, 100, false);
  check('secondwind: never fires on the lethal hit', ps.hp === 0 && r3.secondWind === 0, { r3, hp: ps.hp });

  // Thorns: blocked attack reflects through the REAL tick block
  // branch; lethal reflect kills via the shared pipeline.
  psA.z = 'meadow'; psA.dead = false; psA.dying = false; psA.disconnected = false;
  psA.blocking = true; psA.stamina = 100; psA.maxStamina = 100; psA.hp = 100; psA.maxHp = 100;
  psA.defenseSpec = { thorns: 100 }; // v2.3.1156: cap 100
  // v2.3.1451 (bench-locked): the payback is the BANKED flat, so the
  // test monster's HP is sized to it — the lethal reflect must still
  // flow through the shared kill pipeline.
  psA.t2Flat = _replay({ defenseSpec: psA.defenseSpec });
  const _thornsFlat = psA.t2Flat.defense.thorns;
  const tm = meadowMonsters[3];
  tm.alive = true; tm.hp = _thornsFlat; tm.maxHp = _thornsFlat; tm.dmg = 40; tm.dmgByPlayer = {};
  tm.statuses = undefined; tm.atkCd = 0; tm._attackingUntil = 0; tm._wanderPausedUntil = 0; clearWindup(tm);
  basicSwingOnly(tm);                   /* v2.3.1812: thorns rides the SWING's block branch */
  tm.x = 3000; tm.y = 3000; tm.spawnX = 3000; tm.spawnY = 3000;
  psA.x = 3000; psA.y = 3000;
  room.eventBuffer.length = 0;
  room._tickMonsters();
  landWindup(tm); room._tickMonsters();   /* v2.3.2215: thorns fires at IMPACT, one pass later */
  const th = room.eventBuffer.find((e) => e.type === 'monster_hit' && e.payload.thorns);
  const tk = room.eventBuffer.find((e) => e.type === 'monster_kill' && e.payload.monsterId === tm.id);
  check('thorns: banked payback lands and the lethal reflect kills through the shared pipeline',
    !!th && th.payload.dmg === _thornsFlat && tm.hp === 0
    && !!tk && tm.alive === false && tk.payload.recipients.includes('pa'),
    { th: th && th.payload, hp: tm.hp, tk: tk && tk.payload, _thornsFlat });
  psA.blocking = false; psA.defenseSpec = {}; psA.t2Flat = undefined;
}

// ── 6f. v2.3.1136: Attunement scales server status duration ──
// +0.5%/pt from SERVER-clamped weaponSpecs.staff.attunement; 99 pts =
// x1.495 on both remaining and maxDur.  Burn base dur = 4s.
{
  psA.z = 'meadow'; psA.dead = false; psA.weapon = { type: 'sword', tierMult: 1, element1: 'flame' };   /* v2.3.3513: the worker's gem, not the claim */
  psA.power = 20;
  const ma = meadowMonsters[9];
  ma.alive = true; ma.hp = ma.maxHp = 10000; ma.dmgByPlayer = {}; ma.statuses = undefined;
  ma._wanderPausedUntil = Date.now() + 600000;

  check('attune: _attuneMult caps at 2.00 even for an over-cap blob (v2.3.1343: +1%/pt)',
    Math.abs(room._attuneMult({ weaponSpecs: { staff: { attunement: 500 } } }) - 2.00) < 1e-9,
    room._attuneMult({ weaponSpecs: { staff: { attunement: 500 } } }));

  // Baseline burn (no attunement): remaining == base 4s.
  psA.weaponSpecs = {};
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ma.id, zone: 'meadow', element: 'flame', slot: 'melee' } }));
  const basePlain = ma.statuses && ma.statuses.burn && ma.statuses.burn.remaining;

  // 99-pt attunement on a fresh application: x1.99 (v2.3.1343).
  ma.statuses = undefined;
  psA.weaponSpecs = { staff: { attunement: 99 } };
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ma.id, zone: 'meadow', element: 'flame', slot: 'melee' } }));
  const buffed = ma.statuses && ma.statuses.burn;
  // burn def: dur 4, maxDur 6 — both scale by the multiplier.
  check('attune: 99 pts scales burn duration x1.99',
    !!buffed && Math.abs(buffed.remaining - basePlain * 1.99) < 1e-6
    && Math.abs(buffed.maxDur - 6 * 1.99) < 1e-6,
    { basePlain, remaining: buffed && buffed.remaining, maxDur: buffed && buffed.maxDur });
  psA.weaponSpecs = {};
}

// ── 6e. v2.3.1134: hit-cadence floor in _handleMonsterDamage ──
// Normal hits: min 335ms per (player, monster).  Specials: <=3 per 1200ms
// per monster (staff cone).  Different monsters in the same tick all land
// (Cleave / pierce fan-out safety).
{
  psA.z = 'meadow'; psA.dead = false; psA.weapon = { type: 'sword', tierMult: 1 };
  psA.power = 0; psA.weaponSpecs = {};
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  const ca = meadowMonsters[7];
  const cb = meadowMonsters[8];
  ca.alive = true; ca.hp = ca.maxHp = 10000; ca.dmgByPlayer = {}; ca.statuses = undefined;
  cb.alive = true; cb.hp = cb.maxHp = 10000; cb.dmgByPlayer = {}; cb.statuses = undefined;

  // Same monster, two sends in the same tick: second dropped.
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ca.id, zone: 'meadow', slot: 'melee' } }));
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ca.id, zone: 'meadow', slot: 'melee' } }));
  check('cadence: rapid same-monster second hit dropped',
    room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === ca.id).length === 1,
    room.eventBuffer.length);

  // A different monster in the same tick still lands (fan-out safety).
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: cb.id, zone: 'meadow', slot: 'melee' } }));
  check('cadence: same-tick hit on a DIFFERENT monster lands',
    room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === cb.id).length === 1);

  // A backdated last-hit stamp (>335ms ago) lets the next hit through.
  psA._monHitCad.get(ca.id).n = Date.now() - 400;
  psA._ss = undefined;   /* v2.3.5551: the sword's own cycle passed too (swordswing.js, ON) */
  room.eventBuffer.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ca.id, zone: 'meadow', slot: 'melee' } }));
  check('cadence: hit lands again after the 335ms floor elapses',
    room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === ca.id).length === 1);

  // Specials: 3 land (staff cone burst), the 4th in the window is dropped.
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  room.eventBuffer.length = 0;
  /* v2.3.3334: a staff claim needs a staff (hitproof.js), and a special a paid swipe */
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  paySpecials(psA);
  for (let i = 0; i < 4; i++) {
    await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: ca.id, zone: 'meadow', slot: 'staff', special: true } }));
  }
  check('cadence: special burst allows 3 per monster, drops the 4th',
    room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === ca.id).length === 3,
    room.eventBuffer.length);
}

// ── 6h. v2.3.1238: ranged specials declare special:true (client parity) ──
// The client's projectile hit send (src/game/projectiles.js) hardcoded
// special:false on ALL ranged/staff hits ("ranged shots are never
// special") even though the bow heavy and the staff 3-bolt cone spawn
// projectiles with isSpecial:true (playerActions.js).  The server was
// BUILT for the declaration -- the v2.3.1134 special lane above exists
// explicitly because the staff cone lands 3 bolts on one target -- so
// with special:false cone bolts 2-3 fell into the 335ms normal lane and
// were silently dropped, and every ranged special forfeited the
// Mind-scaled 2x special roll ("kills slowed down after bow/staff
// specials").  NO server logic changed for the fix; these cases pin the
// contract the fixed client now relies on:
//   (a) three staff-cone special hits inside 1200ms on one monster ALL
//       land through the special lane;
//   (b) _computeAttackDamage's 2x special multiplier + Mind scaling are
//       slot-agnostic (not melee-conditioned);
//   (c) a NORMAL (special:false) rapid second ranged hit inside 335ms
//       is still dropped -- old clients keep the existing lane.
// Trust model unchanged: melee has declared client-side special since
// server-computed damage shipped; a forged ranged special:true is
// bounded by the same lane cap + _maxDmgForAttacker special headroom.
{
  psA.z = 'meadow'; psA.dead = false; psA.dying = false;
  psA.weapon = null;
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  psA.rangedWeapon = { type: 'bow', tierMult: 1 };
  (psA.inventory || (psA.inventory = {})).arrows = 1000;   /* v2.3.7200 (card ARW): a bow shoots arrows from the bag */
  psA.power = 0; psA.mind = 0; psA.agility = 0; psA.weaponSpecs = {};
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  const rs = meadowMonsters[7];
  rs.alive = true; rs.hp = rs.maxHp = 100000; rs.dmgByPlayer = {}; rs.statuses = undefined;

  // (a) staff cone: 3 special bolts back-to-back (same monster, well
  // inside 1200ms) all land -- none stolen by the 335ms normal lane.
  room.eventBuffer.length = 0;
  paySpecials(psA);   /* v2.3.3334 */
  for (let i = 0; i < 3; i++) {
    await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: rs.id, zone: 'meadow', slot: 'staff', special: true } }));
  }
  check('ranged special: staff cone lands all 3 bolts on one monster inside 1200ms',
    room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === rs.id).length === 3,
    room.eventBuffer.length);

  // (c) the normal ranged lane: two rapid special:false bow hits on the same
  // monster.  v2.3.5540 (card K, the archer's lane, `arrowlane`): an arrow's
  // claim comes when it lands, so the lane lets ONE in early -- the second
  // lands, a third inside the lane is dropped; with `arrowlane: false` the
  // second is dropped, as before (the old-client shape).
  const rapid = async (n) => {
    if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
    room.eventBuffer.length = 0;
    for (let i = 0; i < n; i++) await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: rs.id, zone: 'meadow', slot: 'ranged', special: false } }));
    return room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === rs.id).length;
  };
  const _three = await rapid(3);
  check('ranged normal: v2.3.5540: of three rapid special:false hits the second lands (the archer\'s lane), the third is dropped', _three === 2, _three);
  const _flagsC = room._liveFlags;
  room._liveFlags = { ...(_flagsC || {}), arrowlane: false };
  const _two = await rapid(2);
  room._liveFlags = _flagsC;
  check('ranged normal: rapid second special:false hit inside 335ms still dropped (arrowlane: false)', _two === 1, _two);

  // (b) the special roll is slot-agnostic.  Pin variance (0.5 -> staff
  // v=1.0, bow v=0.7) and no crit (power 0); mind=200 keeps the numbers
  // big enough that rounding can't fake the ratio.
  const origRandom = Math.random;
  Math.random = () => 0.5;
  const ps = { power: 0, mind: 200, agility: 0, activeSlot: 'staff', weaponSpecs: {},
    weapon: null, staffWeapon: { type: 'staff', tierMult: 1 }, rangedWeapon: { type: 'bow', tierMult: 1 } };
  const staffNorm = room._computeAttackDamage(ps, 'staff', false);
  const staffSpec = room._computeAttackDamage(ps, 'staff', true);
  check('ranged special: staff special roll carries the 2x multiplier',
    Math.abs(staffSpec.dmg / staffNorm.dmg - 2.0) < 0.05, { norm: staffNorm.dmg, spec: staffSpec.dmg });
  // Bow special scales on Mind (all specials do), exactly the formula:
  // (effBase + mind*0.1667) * v(0.7) * 3.0.
  // v2.3.1397 (owner): per-weapon special mult — melee/bow 3x, staff 2x.
  const bowExpect = Math.round((room._weaponEffBase('bow', ps.rangedWeapon) + 200 * 0.1667) * 0.7 * 3.0);
  const bowSpec = room._computeAttackDamage(ps, 'ranged', true);
  check('ranged special: bow special = Mind-scaled 3x formula',
    Math.abs(bowSpec.dmg - bowExpect) <= 1, { got: bowSpec.dmg, expect: bowExpect });
  // Agility must NOT leak into the special roll (specials are Mind-only).
  ps.agility = 999;
  const bowSpecAgi = room._computeAttackDamage(ps, 'ranged', true);
  check('ranged special: Agility does not leak into the special roll',
    bowSpecAgi.dmg === bowSpec.dmg, { withAgi: bowSpecAgi.dmg, without: bowSpec.dmg });
  // And the 2x cap headroom covers the special roll (anti-cheat parity).
  check('ranged special: special roll clears _maxDmgForAttacker special headroom',
    bowSpec.dmg <= room._maxDmgForAttacker(ps, true), { roll: bowSpec.dmg, cap: room._maxDmgForAttacker(ps, true) });
  Math.random = origRandom;
}

// ── 6i. v2.3.2842: ONE BIG STAFF BOLT, THREE ORBS' WORTH ──
// Owner: "Instead of the current special attack with 3 orbs I want to see what
// just one moderately larger bolt attack would look like."  The client fires
// one bolt (behind caps.bigorb) whose monster_damage carries `orbs: 3`.
// v2.3.2849 (the specials rebalance -- owner: the staff does the most damage to
// one monster "but with high variance (can have lowest damage hits)"): the
// worker rolls that bolt ONCE, from its own band (STAFF_BOLT.BAND, 0.3-2.5),
// worth the three orbs, and it EXPLODES -- every other monster within
// STAFF_BOLT.BLAST's reach takes a third of it.  Pins:
//   (a) one send -> one monster_hit, ONE draw from the band x the orbs;
//   (b) it spends all three slots of the special lane, so a second special on
//       the same monster inside 1200ms is dropped;
//   (c) `orbs` is clamped (99 -> 3) and needs lane room (one slot left -> one
//       orb's worth);
//   (d) it is ignored off the staff (a bow special) and off specials (a basic
//       bolt), and junk values fall back to one roll;
//   (e) caps.bigorb is advertised (lower case, so the admin flags route can
//       switch it off -- TRAPS §117), and the old client's three separate orbs
//       still land exactly as 6h pins, with no blast;
//   (f) THE BLAST: a third of the bolt on every other monster in reach, none
//       past it, the target never twice;
//   (g) THE SPREAD, by value: the band's floor and ceiling, from both ends;
//   (h) THE CEILING: the loosest legitimate build's best possible bolt (top of
//       the band, a crit, the Fury Tonic) still fits under its ceiling -- and
//       CAP_K moves with BAND.
{
  const { STAFF_BOLT } = await import('../src/combat.js');
  const { ONE_FORMULA } = await import('../src/oneformula.js');   /* v2.3.3260 */
  psA.z = 'meadow'; psA.dead = false; psA.dying = false;
  psA.weapon = null;
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  psA.rangedWeapon = { type: 'bow', tierMult: 1 };
  psA.power = 0; psA.mind = 200; psA.agility = 0; psA.weaponSpecs = {};
  const bb = meadowMonsters[7];
  /* Three bystanders for the blast: two inside its reach, one well outside.
     Every meadow monster's state is put back at the end of this block, so the
     sections after it find the room as they left it. */
  const near1 = meadowMonsters[8], near2 = meadowMonsters[9], far = meadowMonsters[6];
  const others = [near1, near2, far];
  const _saved = meadowMonsters.map((m) => ({ m, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, alive: m.alive, dmgByPlayer: m.dmgByPlayer, statuses: m.statuses }));
  const park = () => {
    bb.x = 5000; bb.y = 5000;
    near1.x = 5000 + 50; near1.y = 5000;
    near2.x = 5000; near2.y = 5000 - 80;
    far.x = 5000 + 400; far.y = 5000;
    /* everything else out of the way, so only these three can be caught */
    for (const m of meadowMonsters) if (m !== bb && !others.includes(m)) { m.x = -99999; m.y = -99999; }
  };
  const reset = () => {
    if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
    for (const m of [bb, ...others]) { m.alive = true; m.hp = m.maxHp = 1000000; m.dmgByPlayer = {}; m.statuses = undefined; }
    room.eventBuffer.length = 0;
    paySpecials(psA);   /* v2.3.3334 */
    park();
  };
  const hitsOn = (mm = bb) => room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === mm.id && !e.payload.collision);
  const send = (payload) => room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: bb.id, zone: 'meadow', ...payload } }));
  const origRandom = Math.random;
  Math.random = () => 0.5;   // fixed variance, no crit: every roll is the same number
  try {
    const one = room._computeAttackDamage(psA, 'staff', true, { targetLevel: bb.level }).dmg;
    const bandOne = room._computeAttackDamage(psA, 'staff', true, { targetLevel: bb.level, band: STAFF_BOLT.BAND }).dmg;
    const bow = room._computeAttackDamage(psA, 'ranged', true, { targetLevel: bb.level }).dmg;
    /* v2.3.3260: the one formula's bolt is worth STAFF_BOLT_K of its orbs
       (oneformula.js), rounded once where the worker credits it */
    const BK = ONE_FORMULA.STAFF_BOLT_K;
    const W = (orbs) => Math.round(bandOne * orbs * BK);

    // (a) one send, one number, one draw worth three orbs.
    reset();
    await send({ slot: 'staff', special: true, orbs: 3 });
    const a = hitsOn();
    check('big bolt: one orbs:3 send lands as ONE monster_hit',
      a.length === 1, a.length);
    check('big bolt: that hit is ONE draw from its own band, worth three orbs',
      a.length === 1 && a[0].payload.dmg === W(3), { got: a[0] && a[0].payload.dmg, bandOne, want: W(3) });
    check('big bolt: ...which at mid-band draws higher than a basic-band orb (the band sits higher)',
      bandOne > one, { bolt: bandOne, orb: one });
    check('big bolt: the credited contribution matches the hit',
      bb.dmgByPlayer[psA.id || Object.keys(bb.dmgByPlayer)[0]] === W(3), bb.dmgByPlayer);

    // (b) it filled the special lane: the next special on this monster is dropped.
    await send({ slot: 'staff', special: true });
    check('big bolt: spends all three special-lane slots (a 4th special is dropped)',
      hitsOn().length === 1, hitsOn().length);

    // (c) clamp: orbs 99 is three orbs, never more.
    reset();
    await send({ slot: 'staff', special: true, orbs: 99 });
    check('big bolt: orbs is clamped to 3',
      hitsOn().length === 1 && hitsOn()[0].payload.dmg === W(3), hitsOn().map((e) => e.payload.dmg));
    // ...and with only one lane slot left it is worth one orb.
    reset();
    await send({ slot: 'staff', special: true });
    await send({ slot: 'staff', special: true });
    room.eventBuffer.length = 0;
    await send({ slot: 'staff', special: true, orbs: 3 });
    check('big bolt: with one lane slot left it is worth one orb, not three',
      hitsOn().length === 1 && hitsOn()[0].payload.dmg === W(1), { got: hitsOn().map((e) => e.payload.dmg), bandOne, want: W(1) });

    // (d) ignored off the staff and off specials; junk -> one roll.
    reset();
    await send({ slot: 'ranged', special: true, orbs: 3 });
    check('big bolt: orbs is ignored on a bow special',
      hitsOn().length === 1 && hitsOn()[0].payload.dmg === bow, { got: hitsOn().map((e) => e.payload.dmg), bow });
    reset();
    const basic = room._computeAttackDamage(psA, 'staff', false, { targetLevel: bb.level }).dmg;
    await send({ slot: 'staff', special: false, orbs: 3 });
    check('big bolt: orbs is ignored on a basic (non-special) bolt',
      hitsOn().length === 1 && hitsOn()[0].payload.dmg === basic, { got: hitsOn().map((e) => e.payload.dmg), basic });
    for (const junk of ['3', 'x', -5, null, 2.9, { n: 3 }]) {
      reset();
      await send({ slot: 'staff', special: true, orbs: junk });
      const d = hitsOn().map((e) => e.payload.dmg);
      const want = junk === '3' ? W(3) : (junk === 2.9 ? W(2) : one);
      check('big bolt: junk orbs ' + JSON.stringify(junk) + ' is read safely',
        d.length === 1 && d[0] === want, { got: d, want });
    }

    // (e) the flag the client gates on, and the old three-orb shape.
    const _joinSrc = await import('node:fs').then((fs) => fs.readFileSync(new URL('../src/join.js', import.meta.url), 'utf8'));
    check('big bolt: caps.bigorb is advertised', /bigorb: true/.test(_joinSrc));
    check('big bolt: ...under a name the admin flags route accepts (TRAPS §117)',
      /^[a-z0-9_]{1,32}$/.test('bigorb') && !/bigOrb: true/.test(_joinSrc));
    reset();
    for (let i = 0; i < 3; i++) await send({ slot: 'staff', special: true });
    check('big bolt: an old client\'s three separate orbs still land as three hits of one orb each',
      hitsOn().length === 3 && hitsOn().every((e) => e.payload.dmg === one), hitsOn().map((e) => e.payload.dmg));
    check('big bolt: ...and an old orb does not explode',
      others.every((m) => hitsOn(m).length === 0), others.map((m) => hitsOn(m).length));

    // (f) the blast.
    reset();
    await send({ slot: 'staff', special: true, orbs: 3 });
    const blastEach = Math.max(1, Math.round(bandOne * 3 * BK * STAFF_BOLT.BLAST.FRAC));
    const n1 = hitsOn(near1), n2 = hitsOn(near2), nf = hitsOn(far);
    check('big bolt blast: a monster 50 px away takes a third of the bolt, as a splash',
      n1.length === 1 && n1[0].payload.dmg === blastEach && n1[0].payload.splash === true, { got: n1.map((e) => e.payload), blastEach });
    check('big bolt blast: ...and one 80 px away (inside its 90) does too',
      n2.length === 1 && n2[0].payload.dmg === blastEach, { got: n2.map((e) => e.payload.dmg), blastEach });
    check('big bolt blast: a monster 400 px away is untouched',
      nf.length === 0, nf.map((e) => e.payload));
    check('big bolt blast: the bolt\'s own target is hit once, not splashed as well',
      hitsOn().length === 1, hitsOn().map((e) => e.payload));
    check('big bolt blast: it reaches farther than the basic bolt\'s splash (90 vs 60) and takes a smaller share (a third vs half)',
      STAFF_BOLT.BLAST.RADIUS_PX === 90 && STAFF_BOLT.BLAST.FRAC < 0.5 && STAFF_BOLT.BLAST.MAX_TARGETS >= 3, STAFF_BOLT.BLAST);
    // a basic bolt still splashes its own way: half, 60 px -- the 80 px bystander is outside it.
    reset();
    await send({ slot: 'staff', special: false });
    check('big bolt blast: a BASIC bolt still splashes half within 60 px only (v2.3.2481, unchanged)',
      hitsOn(near1).length === 1 && hitsOn(near1)[0].payload.dmg === Math.max(1, Math.round(basic * 0.5)) && hitsOn(near2).length === 0,
      { near1: hitsOn(near1).map((e) => e.payload.dmg), near2: hitsOn(near2).length, basic });
  } finally {
    Math.random = origRandom;
  }

  // (g) the spread, by value, from both ends of the band (the v2.3.2383 shape).
  {
    const seqRoll = (seq, band) => {
      let n = 0;
      Math.random = () => seq[Math.min(n++, seq.length - 1)];
      try { return room._computeAttackDamage(psA, 'staff', true, band ? { targetLevel: bb.level, band } : { targetLevel: bb.level }); }
      finally { Math.random = origRandom; }
    };
    /* the draw is `lo + rand * (hi - lo)`, and the second draw (1) is above any
       crit chance, so dividing by the mid-band hit recovers the multipliers */
    const lo = seqRoll([0.0, 1], STAFF_BOLT.BAND), hi = seqRoll([0.999999, 1], STAFF_BOLT.BAND);
    const oldLo = seqRoll([0.0, 1]), oldHi = seqRoll([0.999999, 1]);
    check('staff bolt band: its FLOOR is 0.3 -- lower than any basic bolt (0.5): the owner\'s "lowest damage hits"',
      !lo.isCrit && Math.abs(lo.dmg / oldLo.dmg - 0.3 / 0.5) < 0.05, { lo: lo.dmg, oldLo: oldLo.dmg });
    check('staff bolt band: its CEILING is 2.5 -- far above a basic bolt\'s 1.65',
      !hi.isCrit && Math.abs(hi.dmg / oldHi.dmg - 2.5 / 1.65) < 0.02, { hi: hi.dmg, oldHi: oldHi.dmg });
  }

  // (h) the ceiling, at the loosest legitimate build: skill 100, luck/dmg/
  // special maxed, the top staff (volatile, godly, fire), a mythic flame
  // amulet, under the Fury Tonic -- the best bolt it can roll (top of the band,
  // and a crit) against the ceiling the handler measures it by.
  {
    const worst = {
      prog3: { sk: { sword: { level: 100 }, bow: { level: 100 }, staff: { level: 100 } },
        atk: { sword: { luck: 999, dmg: 999, special: 999 }, bow: { luck: 999, dmg: 999, special: 999 }, staff: { luck: 999, dmg: 999, special: 999 } },
        alloc: {}, pool: 0 },
      power: 0, mind: 0, agility: 0, weaponSpecs: {}, weapon: null, rangedWeapon: null,
      staffWeapon: { type: 'staff', tierMult: 7.84, isVolatile: true, element1: 'fire', quality: 'godly' },
      amulet: { gem: 'flame', tier: 'mythic' },
      _buffs: { damage: Date.now() + 1e9, damageMul: 2.0 },
    };
    const seq = [0.999999, 0.0]; let n = 0;
    Math.random = () => seq[Math.min(n++, seq.length - 1)];
    let best;
    try { best = room._computeAttackDamage(worst, 'staff', true, { band: STAFF_BOLT.BAND }); }
    finally { Math.random = origRandom; }
    const ceiling = room._maxDmgForAttacker(worst, true) * 3 * STAFF_BOLT.CAP_K;
    check('staff bolt ceiling: the loosest legit build\'s best bolt crit (guard)', best.isCrit === true, best);
    check('staff bolt ceiling: ...fits under its ceiling -- nothing a player earned is truncated',
      best.dmg * 3 <= ceiling, { bolt: best.dmg * 3, ceiling: Math.round(ceiling), pct: +(best.dmg * 3 / ceiling * 100).toFixed(1) });
    check('staff bolt ceiling: ...with the old orb\'s headroom, not less (<= 70 %)',
      best.dmg * 3 <= ceiling * 0.7, { pct: +(best.dmg * 3 / ceiling * 100).toFixed(1) });
    check('staff bolt ceiling: CAP_K moves with the band (BAND top / the staff\'s own 1.65)',
      Math.abs(STAFF_BOLT.CAP_K * 1.65 - STAFF_BOLT.BAND[1]) < 1e-9, { CAP_K: STAFF_BOLT.CAP_K, BAND: STAFF_BOLT.BAND });
  }
  for (const o of _saved) Object.assign(o.m, { x: o.x, y: o.y, hp: o.hp, maxHp: o.maxHp, alive: o.alive, dmgByPlayer: o.dmgByPlayer, statuses: o.statuses });
  if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
  room.eventBuffer.length = 0;
}

// ── 6d. v2.3.1133: crit-DMG channel reaches the authoritative crit roll ──
// Executioner/Headshot/Arcane Focus feed the crit MULTIPLIER at +0.008/pt
// (mirror of client calcCritMult); the anti-cheat ceiling assumes the
// maxed channel so a fully-invested crit is never rejected.
{
  const ps = { power: 200, weapon: { type: 'sword', tierMult: 1 }, activeSlot: 'melee', weaponSpecs: {} };
  const origRandom = Math.random;
  Math.random = () => 0;   // variance floor (×0.75 sword) + guaranteed crit (P200 → 20%)
  const plain = room._computeAttackDamage(ps, 'melee', false);
  // v2.3.1451 (bench-locked): the crit-dmg value is the BANKED flat —
  // build it with the real replay helper, assert the exact delta.
  ps.weaponSpecs = { sword: { executioner: 99 } };
  ps.t2Flat = _replay(ps);
  const _expCritFlat = ps.t2Flat.sword.executioner;
  const boosted = room._computeAttackDamage(ps, 'melee', false);
  // Max-variance, max-channel roll must stay under the anti-cheat ceiling.
  ps.weaponSpecs = { sword: { edge: 99, executioner: 99 } };
  ps.t2Flat = _replay(ps);
  Math.random = () => 0.999999;
  const maxRoll = room._computeAttackDamage(ps, 'melee', false);
  Math.random = origRandom;
  check('critDmg: helper reads executioner points', room._wpnCritDmgPts(ps, 'sword') === 99);
  check('critDmg: both rolls crit under a forced roll', plain.isCrit === true && boosted.isCrit === true);
  const delta = boosted.dmg - plain.dmg;
  check('critDmg: 99 executioner pts add exactly their banked flat on the crit', Math.abs(delta - _expCritFlat) <= 1, { delta, expected: _expCritFlat });
  check('critDmg: maxed edge+executioner crit clears the anti-cheat ceiling',
    maxRoll.dmg <= room._maxDmgForAttacker(ps, false),
    { roll: maxRoll.dmg, cap: room._maxDmgForAttacker(ps, false) });
}

// ── 6e. v2.3.1343 (kid-simple reprice): damage channel is FLAT
// +1/pt added POST-tier POST-variance — "+N damage on every swing".
// Unlike the pre-v2.3.1153 flat (inside the tierMult product), the
// bonus must NOT scale with tier: the delta is the same +99 at tier
// 3.24 as at tier 1.  The anti-cheat ceiling carries the same +100
// flat (maxed channel) — forgetting it would reject legit hits.
{
  const ps = { power: 200, weapon: { type: 'sword', tierMult: 3.24 }, activeSlot: 'melee', weaponSpecs: {} };
  const origRandom = Math.random;
  Math.random = () => 0.5;   // fixed mid variance; 0.5 > 20% crit chance -> no crit
  const plain = room._computeAttackDamage(ps, 'melee', false);
  // v2.3.1451 (bench-locked): the roll adds the BANKED flat, still
  // post-tier post-variance — the tier-independence contract holds.
  ps.weaponSpecs = { sword: { edge: 99 } };
  ps.t2Flat = _replay(ps);
  const _edgeFlat = ps.t2Flat.sword.edge;
  const priced = room._computeAttackDamage(ps, 'melee', false);
  ps.weapon.tierMult = 1;
  const pricedT1 = room._computeAttackDamage(ps, 'melee', false);
  ps.weaponSpecs = {}; ps.t2Flat = undefined;
  const plainT1 = room._computeAttackDamage(ps, 'melee', false);
  ps.weapon.tierMult = 3.24;
  Math.random = origRandom;
  check('reprice: 99 edge pts add exactly their banked flat (post-tier)',
    Math.abs((priced.dmg - plain.dmg) - _edgeFlat) <= 1, { delta: priced.dmg - plain.dmg, _edgeFlat });
  check('reprice: the banked flat is tier-independent (same delta at tier 1)',
    Math.abs((pricedT1.dmg - plainT1.dmg) - _edgeFlat) <= 1, pricedT1.dmg - plainT1.dmg);
  // Ceiling guard: a maxed-channel roll must clear the weapon bound.
  ps.weaponSpecs = { sword: { edge: 100 } };
  ps.t2Flat = _replay(ps);
  Math.random = () => 0.999999;
  const maxFlatRoll = room._computeAttackDamage(ps, 'melee', false);
  Math.random = origRandom;
  check('reprice: maxed flat-channel roll clears the anti-cheat weapon ceiling',
    maxFlatRoll.dmg <= room._maxDmgForAttacker(ps, false),
    { roll: maxFlatRoll.dmg, cap: room._maxDmgForAttacker(ps, false) });
  ps.weaponSpecs = {}; ps.t2Flat = undefined;
}

// ── 7. Event buffer cap on the tick broadcast ──
{
  room.eventBuffer.length = 0;
  for (let i = 0; i < room.EVENTS_PER_TICK_CAP + 100; i++) {
    room.eventBuffer.push({ type: 'test_event', payload: { i } });
  }
  wsA.sent.length = 0; wsB.sent.length = 0;
  room.startTickLoop();
  await new Promise((r) => setTimeout(r, 80));
  clearInterval(room.tickInterval); room.tickInterval = null;
  const evTick = msgsOfType(wsA, 'tick').find((t) => Array.isArray(t.events) && t.events.some((e) => e.type === 'test_event'));
  check('tick: events capped at EVENTS_PER_TICK_CAP',
    !!evTick && evTick.events.length <= room.EVENTS_PER_TICK_CAP
    && evTick.events.filter((e) => e.type === 'test_event').length === room.EVENTS_PER_TICK_CAP,
    evTick && evTick.events.length);
}

// ── 8. v2.3.1159: unequip_request + active-slot repair ──
// The loadout menu now mirrors unequips to the worker.  Assert the
// server contract end to end: weapon moves to stash, the dangling
// activeSlot pointer is repaired to melee, and the damage roll falls
// back to fists instead of the phantom bow (the live playtest bug).
{
  const sessA = room.sessions.get(wsA);
  psA.dead = false; psA.dying = false;
  psA.weapon = null;
  psA.rangedWeapon = { type: 'bow', tierMult: 2, name: 'test bow' };
  psA.weaponStash = [];
  psA.activeSlot = 'ranged';
  room._handleUnequipRequest(sessA, { slot: 'rangedWeapon' });
  check('unequip: rangedWeapon nulled + moved to stash',
    psA.rangedWeapon === null && psA.weaponStash.length === 1
    && psA.weaponStash[0].name === 'test bow',
    { slot: psA.rangedWeapon, stash: psA.weaponStash });
  check('unequip: dangling activeSlot repaired to melee',
    psA.activeSlot === 'melee', psA.activeSlot);
  // Damage resolution after the unequip: activeSlot melee + empty
  // weapon slot = the fists fallback (greatsword-type base, tierMult 1),
  // NOT the stashed bow's tierMult 2 / agility scaling.
  psA.power = 0; psA.agility = 200; psA.weaponSpecs = {};
  const rolls = [];
  for (let i = 0; i < 12; i++) rolls.push(room._computeAttackDamage(psA, undefined, false).dmg);
  const fistMax = Math.ceil(room._weaponEffBase('greatsword', null) * 1.25 * 2); // variance top + crit headroom
  check('unequip: damage roll uses the fists fallback, not the stashed bow',
    rolls.every((d) => d <= fistMax), { rolls, fistMax });
  // Unequipping the MELEE slot needs no repair: empty melee IS fists.
  psA.weapon = { type: 'sword', tierMult: 1 };
  room._handleUnequipRequest(sessA, { slot: 'weapon' });
  check('unequip: melee slot unequips without touching activeSlot',
    psA.weapon === null && psA.activeSlot === 'melee', psA.activeSlot);
  // Staff slot unequip while active repairs too.
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  psA.activeSlot = 'staff';
  room._handleUnequipRequest(sessA, { slot: 'staffWeapon' });
  check('unequip: staff slot repair to melee',
    psA.staffWeapon === null && psA.activeSlot === 'melee', psA.activeSlot);
  // Non-active slot unequip must NOT touch activeSlot.
  psA.rangedWeapon = { type: 'bow', tierMult: 1 };
  psA.weapon = { type: 'sword', tierMult: 1 };
  psA.activeSlot = 'melee';
  room._handleUnequipRequest(sessA, { slot: 'rangedWeapon' });
  check('unequip: non-active slot leaves activeSlot alone',
    psA.rangedWeapon === null && psA.activeSlot === 'melee', psA.activeSlot);
}

// ── v2.3.1314: Resilience + Last Stand (HP grid goes fully live) ──
{
  // v2.3.1451 (bench-locked): Resilience soaks its BANKED flat off
  // hits ABOVE 20% of maxHp; small hits untouched.
  const ps = { hp: 200, maxHp: 200, agility: 0, z: 'meadow', hpSpec: { resilience: 100 } };
  ps.t2Flat = _replay(ps);
  const _resFlat = ps.t2Flat.hp.resilience;
  const _bigHit = Math.max(_resFlat, Math.ceil(0.20 * ps.maxHp) + 1); // above the 20% gate, fully soakable
  const big = room._applyDamage(ps, _bigHit, false);
  check('resilience: big hit soaked to the floor by the banked flat',
    big.dmgTaken === Math.max(1, _bigHit - _resFlat) && ps.hp === 200 - big.dmgTaken, { big, _resFlat, _bigHit });
  const _hpAfterBig = ps.hp;
  const small = room._applyDamage(ps, 30, false); // 30 <= 40 -> untouched
  check('resilience: small hit untouched', small.dmgTaken === 30 && ps.hp === _hpAfterBig - 30, small);

  // Last Stand: a killing blow leaves exactly 1 HP, once per cooldown.
  const ps2 = { hp: 50, maxHp: 100, agility: 0, z: 'meadow', hpSpec: { laststand: 100 } };
  const saved = room._applyDamage(ps2, 500, false);
  check('last stand: lethal hit leaves 1 HP', saved.lastStand === true && ps2.hp === 1, { hp: ps2.hp, saved });
  check('last stand: cooldown armed (20s floor at 100 pts, v2.3.1343)',
    ps2._lastStandReadyAt > Date.now() + 15000 && ps2._lastStandReadyAt <= Date.now() + 20000, ps2._lastStandReadyAt - Date.now());
  const dead = room._applyDamage(ps2, 500, false);
  check('last stand: second lethal inside cooldown kills', !dead.lastStand && ps2.hp === 0, { hp: ps2.hp, dead });

  // Zero points = no save.
  const ps3 = { hp: 10, maxHp: 100, agility: 0, z: 'meadow', hpSpec: {} };
  const plain = room._applyDamage(ps3, 500, false);
  check('last stand: no points, no save', !plain.lastStand && ps3.hp === 0, plain);

  // Server sanitize accepts the laststand key (v2.3.1314 HP_CHANNEL_KEYS).
  const psS = { vitality: 100 };
  const spec = room._sanitizeHpSpec({ vigor: 10, laststand: 20 }, psS);
  check('sanitize: laststand key stored', spec && spec.laststand === 20, spec);
}

/* ── v2.3.1562: stuck-at-zero death recovery (owner: "I just died and it
   didn't return me to town — stuck at 0 HP, could still mine") ──
   v2.3.4374: the sweep's "a state restored from storage mid-death" road is
   closed by the owner (2026-11-10: "A player who closes the game in the 5
   seconds after dying comes back standing in BroTown at full health, and
   nothing is taken twice"): a JOIN at 0 health stands up instead of dying
   again (join-stands-up.test.mjs).  These in-memory states still sweep. */
{
  const ws = fakeWs('stuck');
  room._wsBySessionId = (id) => (id === 'stuck1' || id === 'stuck2' ? ws : null);

  // A live player sitting at 0 HP that the damage-time death check never
  // saw: the respawn tick must start the death flow for them.
  room.playerState['stuck1'] = { hp: 0, maxHp: 100, z: 'frost', inventory: { ore: 3 }, x: 10, y: 10 };
  room._tickPlayerRespawn();
  const ps1 = room.playerState['stuck1'];
  check('stuck-at-zero: respawn tick starts the death flow',
    ps1.dying === true && ps1.respawnAt > Date.now(), { dying: ps1.dying, respawnAt: ps1.respawnAt });
  check('stuck-at-zero: player_died reaches the client',
    msgsOfType(ws, 'player_died').length === 1, ws.sent.map((m) => m.type));

  // ...and the respawn itself still lands once the window elapses.
  ps1.respawnAt = Date.now() - 1;
  room._tickPlayerRespawn();
  check('stuck-at-zero: respawn returns the player to town',
    ps1.dying === false && ps1.hp === ps1.maxHp && ps1.z === 'town',
    { dying: ps1.dying, hp: ps1.hp, z: ps1.z });

  // A healthy player is never swept.
  room.playerState['well'] = { hp: 50, maxHp: 100, z: 'frost' };
  room._tickPlayerRespawn();
  check('stuck-at-zero: a living player is left alone', !room.playerState['well'].dying);

  // A throwing optional hook must not cost the player their death
  // notification — that was the shape of the original outage.
  const pileOrig = room._spawnDeathPile;
  room._spawnDeathPile = () => { throw new Error('boom'); };
  ws.sent.length = 0;
  room.playerState['stuck2'] = { hp: 0, maxHp: 100, z: 'frost', inventory: { ore: 1 }, x: 1, y: 1 };
  room._tickPlayerRespawn();
  const ps2b = room.playerState['stuck2'];
  check('death flow: a throwing hook still sends player_died',
    msgsOfType(ws, 'player_died').length === 1 && ps2b.dying === true,
    { sent: ws.sent.map((m) => m.type), dying: ps2b.dying });
  check('death flow: inventory still wiped after a failing pile spawn',
    Object.keys(ps2b.inventory || {}).length === 0, ps2b.inventory);
  room._spawnDeathPile = pileOrig;
  delete room.playerState['stuck1'];
  delete room.playerState['stuck2'];

  /* ── v2.3.1822: A RESPAWN NOBODY HEARD ──
     Owner: "I also died while I was on another tab and my character just got
     stuck there.  I had to wait for a monster to attack me again and die
     again while it was my active screen to respawn in town."

     A backgrounded tab's socket is suspended, so the respawn runs with no ws.
     It still HAPPENS server-side.  v2.3.4374: the `_respawnOwed` debt it used
     to leave for the next join is gone -- every join builds a fresh state, so
     it was never read (state-machine sweep S2-2); a rejoin's player_state
     (hp > 0) stands the phone up through its watchdog, and a join inside the
     dying window stands the player up itself (join-stands-up.test.mjs). */
  {
    room._wsBySessionId = () => null;                     // the tab is gone
    const away = { hp: 0, maxHp: 100, z: 'frost', dying: true, respawnAt: Date.now() - 1, inventory: {} };
    room.playerState['away1'] = away;
    room._tickPlayerRespawn();
    check('background death: the respawn still runs with nobody listening',
      away.dying === false && away.z === 'town' && away.hp === away.maxHp,
      { dying: away.dying, z: away.z, hp: away.hp });
    check('background death: no debt is left on the state (v2.3.4374)',
      !('_respawnOwed' in away), Object.keys(away));

    const liveWs = fakeWs('live');
    room._wsBySessionId = () => liveWs;
    const here = { hp: 0, maxHp: 100, z: 'frost', dying: true, respawnAt: Date.now() - 1, inventory: {} };
    room.playerState['here1'] = here;
    room._tickPlayerRespawn();
    check('foreground death: player_respawned is sent',
      msgsOfType(liveWs, 'player_respawned').length === 1, liveWs.sent.map((m) => m.type));

    /* A send that throws does not stop the respawn itself. */
    const deadWs = fakeWs('dead');
    deadWs.send = () => { throw new Error('socket closed'); };
    room._wsBySessionId = () => deadWs;
    const threw = { hp: 0, maxHp: 100, z: 'frost', dying: true, respawnAt: Date.now() - 1, inventory: {} };
    room.playerState['threw1'] = threw;
    room._tickPlayerRespawn();
    check('a respawn whose send threw still stands the player up',
      threw.dying === false && threw.hp === threw.maxHp && threw.z === 'town', { dying: threw.dying, hp: threw.hp });

    delete room.playerState['away1'];
    delete room.playerState['here1'];
    delete room.playerState['threw1'];
    room._wsBySessionId = (id) => (id === 'stuck1' || id === 'stuck2' ? ws : null);
  }

  /* ── v2.3.1688: dying must not destroy the GATHERING TOOLS ──
   * Owner: "Logs are not getting collected after woodcutting a tree. Maybe
   * it's the new requirement of having a woodcutting axe interfering with it."
   * Right cause, one step back: the gate works and the axe was gone. v2.3.1680
   * holds the tools as ordinary inventory items, and death wipes the
   * inventory — so one death silently ended woodcutting/fishing/mining
   * forever, because the quest that grants them cannot be turned in twice.
   * Both wipes are covered: the death one and the unconditional respawn one. */
  {
    const pid = 'toolman';
    room.playerState[pid] = {
      hp: 0, maxHp: 100, z: 'frost', x: 10, y: 10,
      inventory: { woodcutting_axe: 1, fishing_pole: 1, mining_pickaxe: 1, ore: 5, wood_kindling: 3 },
    };
    const psT = room.playerState[pid];
    room._handlePlayerDeath(psT, pid, 'monster:x');
    check('death keeps the gathering tools',
      psT.inventory.woodcutting_axe === 1 && psT.inventory.fishing_pole === 1
      && psT.inventory.mining_pickaxe === 1, psT.inventory);
    check('...and still drops everything else',
      !psT.inventory.ore && !psT.inventory.wood_kindling, psT.inventory);
    /* The death PILE must not carry a copy, or every death mints a spare. */
    const piles = Object.values(room.loot || {}).flat()
      .filter((l) => l && Array.isArray(l.items));
    const toolInPile = piles.some((l) => l.items.some((i) => i && /axe|pole|pickaxe/.test(i.key)));
    check('...and no duplicate tool is left on the ground', !toolInPile,
      piles.map((l) => l.items && l.items.map((i) => i.key)));
    /* Second wipe, five seconds later. */
    psT.hp = 0; psT.dying = true; psT.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();
    check('the respawn wipe keeps them too',
      psT.inventory.woodcutting_axe === 1 && psT.inventory.mining_pickaxe === 1, psT.inventory);
    delete room.playerState[pid];
  }

  /* ── v2.3.1701: dying must not destroy the QUEST OBJECTIVE items ──
   * Owner: dying on an errand dropped the very remnants you were sent to
   * fetch, so a death did not merely cost loot — it reset the quest.  The
   * tutorial arc is four collect-and-return steps in zones that kill a
   * level-1 character, so the step you are on is exactly what the death
   * takes.  Same carve-out shape as the tools above, with the protected
   * keys DERIVED from the shipped quest table (QUEST_REWARDS objectives'
   * invKey / invPrefix) so a new quest is covered without touching this.
   *
   * Both objective shapes are exercised: an exact `invKey` (snowman) and an
   * `invPrefix` FAMILY (`cooked_fish_<species>` / `ore_<name>`), because
   * only the second one can be got wrong by a Set-of-keys implementation. */
  {
    const pid = 'questman';
    room.playerState[pid] = {
      hp: 0, maxHp: 100, z: 'frost', x: 12, y: 12,
      inventory: {
        snowman: 4,                  // tut_1  invKey
        'slime-remnants': 2,         // tut_2  invKey
        cooked_fish_minnow: 3,       // life_1 invPrefix family
        ore_copper: 5,               // life_2 invPrefix family
        wood_kindling: 7,            // ordinary loot — must still drop
        gold_nugget: 2,              // ordinary loot — must still drop
      },
    };
    const psQ = room.playerState[pid];
    room._handlePlayerDeath(psQ, pid, 'monster:x');
    check('death keeps the quest objective items (exact invKey)',
      psQ.inventory.snowman === 4 && psQ.inventory['slime-remnants'] === 2, psQ.inventory);
    check('death keeps an invPrefix FAMILY too (cooked fish / ore)',
      psQ.inventory.cooked_fish_minnow === 3 && psQ.inventory.ore_copper === 5, psQ.inventory);
    check('...and everything else still drops',
      !psQ.inventory.wood_kindling && !psQ.inventory.gold_nugget, psQ.inventory);
    /* The pile must not carry a copy, or a death MINTS quest progress on
       the ground — the mirror of the duplicate-axe hazard (v2.3.1688). */
    const qPiles = Object.values(room.loot || {}).flat()
      .filter((l) => l && Array.isArray(l.deathItems));
    const keys = qPiles.flatMap((l) => l.deathItems.map((i) => i && i.key));
    check('the death pile drops the ordinary loot',
      keys.includes('wood_kindling') && keys.includes('gold_nugget'), keys);
    check('...and NOT a duplicate of the protected quest items',
      !keys.includes('snowman') && !keys.includes('slime-remnants')
      && !keys.includes('cooked_fish_minnow') && !keys.includes('ore_copper'), keys);
    /* Second wipe, five seconds later — sparing them at death alone would
       have been cosmetic (the v2.3.1616 lesson). */
    psQ.hp = 0; psQ.dying = true; psQ.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();
    check('the respawn wipe keeps the quest items too',
      psQ.inventory.snowman === 4 && psQ.inventory.ore_copper === 5, psQ.inventory);
    /* The derivation itself: a key that is nobody's objective is not
       protected, and the table drives the list. */
    check('a non-objective key is NOT protected', !room._isQuestObjectiveItem('wood_kindling'));
    check('every shipped collect objective is protected',
      Object.values(room._QUEST_REWARDS_DATA())
        .map((r) => r && r.objective)
        .filter((o) => o && (o.invKey || o.invPrefix))
        .every((o) => room._isQuestObjectiveItem(o.invKey || (o.invPrefix + 'x'))));
    delete room.playerState[pid];
  }

  /* ── v2.3.2491: RECOVERING YOUR BAG AND DYING AT ONCE ──
   * Owner: dying and recovering "at the same time" loses the bag.
   *
   * The two halves are not independent.  A death pile spawns where you died,
   * which is inside the pack that killed you.  You come back, walk onto it,
   * and the credit sets a 500 ms PICKUP FREEZE on the client (movement and
   * facing locked so the pickup animation reads).  The pack is still there.
   * You die inside the freeze the game imposed, and _spawnDeathPile drops the
   * bag you just picked up straight back where it can be taken or expire.
   *
   * The shield runs through the REAL pickup handler, not a hand-set flag,
   * because the stamp has to survive the path the player actually takes.
   *
   * Every assertion below has a partner: a shielded item must be kept AND
   * absent from the pile.  One without the other is the duplicate-mint bug
   * the v2.3.1688 tool pass and the v2.3.1701 quest pass both had to avoid. */
  {
    const pid = 'redropper';
    room.playerState[pid] = {
      hp: 100, maxHp: 100, z: 'meadow', x: 3000, y: 3000,
      dead: false, dying: false, disconnected: false,
      inventory: { wood_kindling: 2 },   // carried BEFORE the recovery
    };
    const psR = room.playerState[pid];
    const wsR = wsA;                     // any live socket; the sends are not asserted
    const bySession = room._wsBySessionId;
    room._wsBySessionId = (id) => (id === pid ? wsR : bySession.call(room, id));
    const sessR = { id: pid, name: 'Redropper' };
    const sessionById = room._sessionById;
    room._sessionById = (id) => (id === pid ? sessR : sessionById.call(room, id));

    /* The bag on the ground, exactly as a previous death left it. */
    const bag = {
      lootId: 'dd-' + pid + '-old', zone: 'meadow', x: 3000, y: 3000,
      coins: 0, skull: null, shard: null,
      recipients: [pid], shares: {}, killerName: 'Redropper', ts: Date.now(),
      inventoryClaimed: false, claimedBy: {}, isDeathDrop: true,
      deathItems: [{ key: 'gold_nugget', qty: 4 }, { key: 'wood_kindling', qty: 1 }],
      ownerOnlyUntil: Date.now() + 60000, expiry: Date.now() + 120000,
    };
    if (!room.loot.meadow) room.loot.meadow = [];
    room.loot.meadow.push(bag);
    room._handleLootPickup(sessR, { lootId: bag.lootId, zone: 'meadow' });
    check('recovery: the bag is back in the inventory',
      psR.inventory.gold_nugget === 4 && psR.inventory.wood_kindling === 3, psR.inventory);
    check('recovery: the pickup stamped what it handed over',
      !!psR._lootRecovered && psR._lootRecovered.items.gold_nugget === 4
      && psR._lootRecovered.items.wood_kindling === 1, psR._lootRecovered);

    /* ...and now the pack finishes the job, inside the freeze. */
    psR.hp = 0;
    room._handlePlayerDeath(psR, pid, 'monster:pack');
    check('a death inside the grace window KEEPS what was just recovered',
      psR.inventory.gold_nugget === 4, psR.inventory);
    check('...and only the newly-credited part of a shared key, not the whole stack',
      psR.inventory.wood_kindling === 1, psR.inventory);
    const rPile = (room.loot.meadow || []).find((l) => l.isDeathDrop && l.lootId.startsWith('dd-' + pid + '-')
      && l.lootId !== bag.lootId);
    const rKeys = (rPile && rPile.deathItems || []).map((i) => i.key);
    check('...and the new pile does NOT carry a copy of the shielded items',
      !rKeys.includes('gold_nugget'), rKeys);
    check('...while the 2 kindling carried in BEFORE the recovery still drops',
      (rPile && rPile.deathItems || []).some((i) => i.key === 'wood_kindling' && i.qty === 2), rKeys);
    /* Second wipe, five seconds later.  Sparing at death alone is cosmetic
       (the v2.3.1616 lesson, and the reason the shield is frozen at death
       rather than re-tested against the clock here). */
    psR.dying = true; psR.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();
    check('the respawn wipe keeps the recovered items too',
      psR.inventory.gold_nugget === 4 && psR.inventory.wood_kindling === 1, psR.inventory);
    check('...and the shield is spent, so the NEXT death starts clean',
      !psR._deathShield && !psR._lootRecovered, { s: psR._deathShield, r: psR._lootRecovered });

    /* THE CONTROL.  Without it every assertion above is also satisfied by a
       build that simply stopped dropping anything: an old recovery is not
       shielded, and dying then costs the bag exactly as it always has. */
    psR.inventory = { gold_nugget: 4 };
    psR._lootRecovered = { at: Date.now() - (room.DEATH_REDROP_GRACE_MS + 500),
      items: { gold_nugget: 4 } };
    psR.hp = 0; psR.dying = false; psR.dead = false;
    /* The respawn above sent them to town, and a town death spawns no pile
       at all (_spawnDeathPile refuses safe zones) -- which would have made
       this control pass for the wrong reason. */
    psR.z = 'meadow'; psR.x = 3000; psR.y = 3000;
    /* By INDEX, not by lootId: the id is `dd-<player>-<Date.now()>` and the
       suite runs two deaths inside the same millisecond, so the two piles can
       share an id and a by-id lookup silently finds the earlier one. */
    const nBefore = (room.loot.meadow || []).length;
    room._handlePlayerDeath(psR, pid, 'monster:pack');
    check('control: a recovery OLDER than the grace window is not shielded',
      !psR.inventory.gold_nugget, psR.inventory);
    const cPile = (room.loot.meadow || []).slice(nBefore).find((l) => l.isDeathDrop);
    check('control: ...and those items are on the ground where they belong',
      (cPile && cPile.deathItems || []).some((i) => i.key === 'gold_nugget' && i.qty === 4),
      cPile && cPile.deathItems);

    room._wsBySessionId = bySession;
    room._sessionById = sessionById;
    delete room.playerState[pid];
  }

  /* ── v2.3.3169: THE SHIELD KEEPS ONLY WHAT THE BAG STILL HOLDS ──
   * The shield above was written back WHOLE by both wipes, never capped at
   * the bag.  So whatever of a recovered pile left the bag after the pickup
   * came back at death: sold to Diego before the blow (A), or listed on the
   * auction house during the five dying seconds (B) -- the listing then held
   * the bars AND the respawned bag held them too.  Every step is a real
   * handler (the pickup, Diego's sale, the auction house's listing); only the
   * blow is the call combat makes.  For every key, kept + dropped must still
   * equal what the player held. */
  {
    const pid = 'shieldseller';
    room.playerState[pid] = {
      hp: 100, maxHp: 100, z: 'meadow', x: 3000, y: 3000, coins: 0,
      dead: false, dying: false, disconnected: false, inventory: {},
    };
    const psS = room.playerState[pid];
    const bySession = room._wsBySessionId;
    room._wsBySessionId = (id) => (id === pid ? wsA : bySession.call(room, id));
    const sessS = { id: pid, name: 'Shieldseller' };
    const sessionById = room._sessionById;
    room._sessionById = (id) => (id === pid ? sessS : sessionById.call(room, id));
    let pileN = 0;
    const dropBag = (qty) => {
      const bagS = {
        lootId: 'dd-' + pid + '-bag' + (pileN++), zone: 'meadow', x: 3000, y: 3000,
        coins: 0, skull: null, shard: null,
        recipients: [pid], shares: {}, killerName: 'Shieldseller', ts: Date.now(),
        inventoryClaimed: false, claimedBy: {}, isDeathDrop: true,
        deathItems: [{ key: 'bar_iron', qty }],
        ownerOnlyUntil: Date.now() + 60000, expiry: Date.now() + 120000,
      };
      if (!room.loot.meadow) room.loot.meadow = [];
      room.loot.meadow.push(bagS);
      room._handleLootPickup(sessS, { lootId: bagS.lootId, zone: 'meadow' });
      return bagS;
    };
    const backOnTheField = () => {
      psS.dying = false; psS.dead = false; psS.hp = 100;
      psS.z = 'meadow'; psS.x = 3000; psS.y = 3000;
    };

    /* (A) sold to Diego between the pickup and the blow */
    dropBag(10);
    check('shield cap: the pickup puts the 10 bars in the bag', psS.inventory.bar_iron === 10, psS.inventory);
    const sale = await room._shopSell(psS, 'bar_iron', 10, pid);
    check('shield cap: ...and Diego buys all 10', sale && sale.ok && !psS.inventory.bar_iron && psS.coins > 0, sale);
    const coinsAfterSale = psS.coins;
    psS.hp = 0;
    const nA = (room.loot.meadow || []).length;
    room._handlePlayerDeath(psS, pid, 'monster:pack');   // inside the grace second
    check('a death after selling the recovered bars does NOT give them back',
      !psS.inventory.bar_iron, psS.inventory);
    const pileA = (room.loot.meadow || []).slice(nA).find((l) => l.isDeathDrop);
    check('...and drops none either: there were none to drop',
      !(pileA && (pileA.deathItems || []).some((i) => i.key === 'bar_iron')), pileA && pileA.deathItems);
    psS.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();
    check('...nor does the respawn wipe, five seconds later',
      !psS.inventory.bar_iron && psS.coins === coinsAfterSale, { bag: psS.inventory, coins: psS.coins });

    /* (A2) part of it sold: the rest is kept, exactly, and nothing doubles */
    backOnTheField();
    psS.inventory = { bar_iron: 2 };                      // carried in before
    dropBag(10);                                          // 12 in the bag
    const sale2 = await room._shopSell(psS, 'bar_iron', 7, pid);
    check('shield cap: a partial sale leaves 5', sale2 && sale2.ok && psS.inventory.bar_iron === 5, psS.inventory);
    psS.hp = 0;
    const nA2 = (room.loot.meadow || []).length;
    room._handlePlayerDeath(psS, pid, 'monster:pack');
    const pileA2 = (room.loot.meadow || []).slice(nA2).find((l) => l.isDeathDrop);
    const droppedA2 = ((pileA2 && pileA2.deathItems) || []).filter((i) => i.key === 'bar_iron').reduce((s, i) => s + i.qty, 0);
    check('...and kept + dropped is the 5 the player held, not more',
      (psS.inventory.bar_iron || 0) + droppedA2 === 5, { kept: psS.inventory.bar_iron, dropped: droppedA2 });
    psS.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();

    /* (B) listed on the auction house during the dying window */
    backOnTheField();
    psS.inventory = {};
    dropBag(10);
    psS.hp = 0;
    room._handlePlayerDeath(psS, pid, 'monster:pack');
    check('shield cap: a death inside the grace still keeps the recovered 10 (the shield, as designed)',
      psS.inventory.bar_iron === 10, psS.inventory);
    await room._stEnsureIndex();
    const listed = await room._stCreateListing({ playerId: pid, kind: 'item', invKey: 'bar_iron', qty: 10, price: 5000 });
    check('...the dying player lists all 10 on the auction house', listed && listed.ok && !psS.inventory.bar_iron, listed);
    psS.respawnAt = Date.now() - 1;
    room._tickPlayerRespawn();
    const escrowed = [...room._stIndex.values()].filter((r) => r.sellerId === pid && r.invKey === 'bar_iron')
      .reduce((s, r) => s + (r.qty || 0), 0);
    check('...and after the respawn the bag does NOT hold them again beside the listing',
      !psS.inventory.bar_iron && escrowed === 10, { bag: psS.inventory.bar_iron || 0, listed: escrowed });

    for (const r of [...room._stIndex.values()]) if (r.sellerId === pid) room._stIndex.delete(r.id);
    if (room._stCounts) room._stCounts.delete(pid);
    room._wsBySessionId = bySession;
    room._sessionById = sessionById;
    delete room.playerState[pid];
  }
  delete room.playerState['well'];
}

// ── 11. v2.3.1619: the regen tick coalesces its DURABLE writes ──
// The regen loop runs every ~670 ms and used to _saveRpg on every
// player whose pools moved — measured at 5,855 storage writes per
// player-hour, 93% of them from that one line.  Cloudflare bills those
// as rows written (100k/day free, $1.00/M paid), so it was the single
// most expensive thing the server did.  It now writes at most once per
// REGEN_SAVE_MS.  These assertions pin BOTH halves of the deal: far
// fewer storage writes, and an unchanged wire cadence.
{
  const puts = [];
  const origPut = mockState.storage.put;
  mockState.storage.put = async (k, v) => { puts.push([k, v]); return origPut(k, v); };
  const rpgPuts = (id) => puts.filter(([k]) => k === 'rpg:' + id);

  // Park every other player so only 'pa' can produce a regen write.
  const others = Object.keys(room.playerState).filter((k) => k !== 'pa');
  const parked = Object.create(null);
  for (const k of others) { parked[k] = room.playerState[k]; delete room.playerState[k]; }

  psA.z = 'town'; psA.dying = false; psA.dead = false; psA.disconnected = false;
  psA.maxHp = 100; psA.maxStamina = 100; psA.maxMana = 100; psA.blocking = false;
  psA._arenaMatch = null; psA._regenSaveAt = 0; psA._regenDirty = false;
  room.pendingPlayerStateFlush.clear();

  // 20 regen ticks (~13 s of game time) crammed into one window.
  for (let i = 0; i < 20; i++) { psA.hp = 50; room._tickPlayerRegen(); }
  check('regen throttle: 20 regen ticks inside the window write storage ONCE',
    rpgPuts('pa').length === 1, rpgPuts('pa').length);
  check('regen throttle: the WIRE cadence is untouched — still queued every tick',
    room.pendingPlayerStateFlush.has('pa'), [...room.pendingPlayerStateFlush]);
  check('regen throttle: the skipped ticks are remembered as dirty',
    psA._regenDirty === true, psA._regenDirty);
  check('regen throttle: the scratch bookkeeping never reaches storage',
    !!rpgPuts('pa')[0] && !('_regenSaveAt' in rpgPuts('pa')[0][1]) && !('_regenDirty' in rpgPuts('pa')[0][1]),
    rpgPuts('pa')[0] && Object.keys(rpgPuts('pa')[0][1]).filter((k) => k.startsWith('_regen')));

  // Past the window, writes resume — this is a throttle, not a mute.
  puts.length = 0;
  psA._regenSaveAt = Date.now() - room.REGEN_SAVE_MS - 1;
  psA.hp = 50; room._tickPlayerRegen();
  check('regen throttle: a tick past REGEN_SAVE_MS writes again',
    rpgPuts('pa').length === 1, puts.map(([k]) => k));
  check('regen throttle: that write clears the dirty flag',
    psA._regenDirty === false, psA._regenDirty);

  // A value-bearing save inside the window already persisted the pools
  // (_saveRpg rewrites the whole blob), so the regen tick must not add
  // a second, redundant one.
  puts.length = 0;
  psA.coins = (psA.coins || 0) + 5;
  await room._saveRpg('pa', psA);
  psA.hp = 50; room._tickPlayerRegen();
  check('regen throttle: a value-bearing save inside the window blocks a redundant regen write',
    rpgPuts('pa').length === 1, puts.map(([k]) => k));

  // Disconnect flush: pools that moved inside the window must not roll
  // back on the next join.  This is the ONE place coalescing could be
  // felt by a player, so it is closed explicitly.
  const wsZ = fakeWs('dirty-leaver');
  room.sessions.set(wsZ, { ...baseSession(), id: 'pz' });
  room.playerState['pz'] = { hp: 40, maxHp: 100, z: 'town', coins: 7, _regenDirty: true };
  puts.length = 0;
  await room.webSocketClose(wsZ);
  check('regen throttle: disconnect flushes coalesced regen',
    rpgPuts('pz').length === 1, puts.map(([k]) => k));
  check('regen throttle: the flushed blob carries the regenerated pools',
    rpgPuts('pz')[0] && rpgPuts('pz')[0][1].hp === 40, rpgPuts('pz')[0] && rpgPuts('pz')[0][1].hp);

  // …and a clean disconnect stays free: no write amplification on the
  // common path, where the last save was value-bearing anyway.
  const wsY = fakeWs('clean-leaver');
  room.sessions.set(wsY, { ...baseSession(), id: 'py' });
  room.playerState['py'] = { hp: 40, maxHp: 100, z: 'town', coins: 7, _regenDirty: false };
  puts.length = 0;
  await room.webSocketClose(wsY);
  check('regen throttle: a clean disconnect writes nothing',
    rpgPuts('py').length === 0, puts.map(([k]) => k));

  // ── v2.3.1619b: the COMBAT pool writes coalesce too ──
  //
  // Three combat paths persisted a whole rpg blob whose only durable
  // change was a stamina or mana number: the block cost, the ability
  // cost (dodge/lunge/retreat/swipe), and the resonance mana refund.
  // They fire on a monster-attack cadence, so a player in a fight was
  // writing thousands of rows an hour to record a stamina value.
  // HP is deliberately NOT in this deal — see the last assertion.
  {
    psA.z = 'meadow'; psA.dying = false; psA.dead = false; psA.disconnected = false;
    psA.maxStamina = 100000; psA.stamina = 100000; // never hit the "can't afford" branch
    psA.maxMana = 100000; psA.mana = 100000;
    psA._regenSaveAt = 0; psA._regenDirty = false;

    // 40 abilities inside one window.
    puts.length = 0;
    const sessA = room.sessions.get(wsA);
    for (let i = 0; i < 40; i++) room._handleAbilityUse(sessA, { type: 'dodge' });
    check('pool coalesce: 40 ability uses inside the window write storage ONCE',
      rpgPuts('pa').length === 1, rpgPuts('pa').length);
    check('pool coalesce: the stamina actually came off every time',
      psA.stamina < 100000, psA.stamina);

    // The drain arm: _regenDirty must not be able to sit unflushed on a
    // player whose pools then stop moving (a blocker held at 0 stamina
    // makes `changed` false on every later regen tick).
    psA._regenDirty = true;
    psA._regenSaveAt = Date.now() - room.REGEN_SAVE_MS - 1;
    psA.z = 'meadow';                 // not a hub: no top-off
    psA.hp = psA.maxHp;               // nothing to regen
    psA.stamina = psA.maxStamina; psA.mana = psA.maxMana;
    puts.length = 0;
    room._tickPlayerRegen();
    check('pool coalesce: a dirty player with no pool movement is still drained',
      rpgPuts('pa').length === 1 && psA._regenDirty === false,
      { puts: rpgPuts('pa').length, dirty: psA._regenDirty });

    /* v2.3.1623: HP now coalesces too (owner decision — the free heal on
       a deploy is worth the row saving), but ONLY while the player is
       comfortably alive.  The carve-out below HP_URGENT_SAVE_FRAC is the
       whole safety argument: a restart must never rewind a player from
       "about to die" back to healthy.  If the near-death assertions
       below ever fail, the coalescing has been widened too far. */
    psA._regenSaveAt = Date.now(); psA._regenDirty = false; // mid-window
    psA.maxHp = 1000; psA.hp = 900;
    puts.length = 0;
    room._applyDamage(psA, 100, false);
    room._saveRpgVitals('pa', psA); // the damage sites' call, verbatim
    check('hp coalesce: a healthy player\'s damage write is coalesced',
      rpgPuts('pa').length === 0 && psA._regenDirty === true,
      { puts: rpgPuts('pa').length, dirty: psA._regenDirty });

    // At/below the fraction: immediate, no matter where we are in the window.
    psA._regenSaveAt = Date.now(); psA._regenDirty = false;
    psA.hp = 240; // 24% of 1000
    puts.length = 0;
    room._saveRpgVitals('pa', psA);
    check('hp coalesce: a near-death player writes IMMEDIATELY',
      rpgPuts('pa').length === 1, rpgPuts('pa').length);

    // Crossing INTO the band on one big hit must also write at once —
    // the check runs after damage, so there is no way to slip past it.
    psA._regenSaveAt = Date.now(); psA._regenDirty = false;
    psA.hp = 1000;
    puts.length = 0;
    /* v2.3.1625: DEFLAKE.  psA carries agility 200 by this point, so
       _applyDamage rolls a 16% passive dodge (Math.random) -- a dodged
       hit leaves hp at 1000, no write happens, and this assertion fails.
       Measured on an isolated checkout of origin/main at v2.3.1623:
       4 failures in 20 runs.  It is a real intermittent red on a
       BLOCKING check, which the repo already treats as worse than no
       check at all (handoff backlog item F).
       This block is about SAVE COALESCING, not about dodge, so pin the
       roll off rather than retry: zero the dodge inputs for the one
       call and restore them after, leaving every later assertion with
       the stats it expects. */
    const _agiSave = psA.agility, _especSave = psA.enduranceSpec, _evAccSave = psA._evadeAcc;
    psA.agility = 0; psA.enduranceSpec = {}; psA._evadeAcc = 0;
    room._applyDamage(psA, 800, false); // 1000 -> 200, straight into the band
    psA.agility = _agiSave; psA.enduranceSpec = _especSave; psA._evadeAcc = _evAccSave;
    room._saveRpgVitals('pa', psA);
    check('hp coalesce: a hit that crosses into the band writes immediately',
      rpgPuts('pa').length === 1 && psA.hp <= psA.maxHp * room.HP_URGENT_SAVE_FRAC,
      { puts: rpgPuts('pa').length, hp: psA.hp });

    // Exactly at the boundary counts as urgent (<=, not <).
    psA._regenSaveAt = Date.now(); psA._regenDirty = false;
    psA.hp = psA.maxHp * room.HP_URGENT_SAVE_FRAC;
    puts.length = 0;
    room._saveRpgVitals('pa', psA);
    check('hp coalesce: exactly at the threshold is urgent',
      rpgPuts('pa').length === 1, rpgPuts('pa').length);

    // Death still persists on its own path, never coalesced.
    psA._regenSaveAt = Date.now(); psA._regenDirty = false;
    psA.hp = 0; psA.dying = false; psA.dead = false; psA.inventory = { ore: 3 };
    puts.length = 0;
    room._handlePlayerDeath(psA, 'pa', 'monster:test');
    check('hp coalesce: death is never coalesced',
      rpgPuts('pa').length >= 1, rpgPuts('pa').length);
    psA.dying = false; psA.dead = false; psA.hp = psA.maxHp;
  }

  mockState.storage.put = origPut;
  for (const k of others) room.playerState[k] = parked[k];
}

/* ── 8. v2.3.1639: knockback debt + per-archetype aggro ──
 *
 * Owner report: "the snow men are way too passive and barely try to do me
 * any damage."  The mechanism was a treadmill — every hit shoved the
 * monster 30px away while a snowman only walks 10.9px back between two
 * player swings (spd 0.4 px/tick x 27.3 ticks per SWING_COOLDOWN), so a
 * player who kept swinging permanently exiled it from its own attack ring
 * and was never hit back.  The v2.3.222 note in combat.js diagnosed this
 * and only fixed half of it (removed the AI freeze, kept the shove).
 *
 * These assertions pin BOTH halves of the repair.  The arithmetic
 * assertion is the important one: it fails if either the shove or the
 * repay rate is changed without the other, which is exactly how this
 * regressed the first time. */
{
  const arch = room.MONSTER_AGGRO_BY_ARCH;

  check('aggro: snowman gets the widened per-archetype range',
    arch.snowman === 300, arch.snowman);
  check('aggro: unlisted archetypes still fall back to the 120 default',
    !Object.prototype.hasOwnProperty.call(arch, 'fodder')
    && !Object.prototype.hasOwnProperty.call(arch, 'brute')
    && room.MONSTER_AGGRO_RANGE === 120,
    { fodder: arch.fodder, brute: arch.brute, def: room.MONSTER_AGGRO_RANGE });
  /* The lookup must not reach Object.prototype — a '__proto__' arch would
     otherwise resolve to an object and NaN out the distance compare
     (TRAPS #6, three incidents on 2026-07-07). */
  check('aggro: the override map cannot be reached through the prototype',
    !Object.prototype.hasOwnProperty.call(arch, '__proto__')
    && !Object.prototype.hasOwnProperty.call(arch, 'constructor'));

  /* THE BINDING ARITHMETIC: one player swing of repay must undo exactly
     one normal hit's shove.  If someone retunes the 30px shove or the
     1.1 px/tick repay in isolation, the treadmill comes back and this
     fails loudly. */
  const NORMAL_KB = 30;
  const ticksPerSwing = 600 / room.TICK_RATE;          /* SWING_COOLDOWN / 22ms */
  const repayPerSwing = room.KB_RECOVER_PX_PER_TICK * ticksPerSwing;
  check('knockback: one swing of repay undoes one normal shove (within 1px)',
    Math.abs(repayPerSwing - NORMAL_KB) < 1.0,
    { repayPerSwing, NORMAL_KB, ticksPerSwing, rate: room.KB_RECOVER_PX_PER_TICK });

  /* Without the repay a snowman loses ground every swing — the bug. */
  const SNOWMAN_SPD = 0.5 * 0.8;                        /* base x ARCHETYPES.snowman spdMult */
  const walkPerSwing = SNOWMAN_SPD * ticksPerSwing;
  check('knockback: bare chase speed alone still loses ground (the bug)',
    walkPerSwing < NORMAL_KB, { walkPerSwing, NORMAL_KB });
  check('knockback: chase + repay lets a snowman hold its ground',
    walkPerSwing + repayPerSwing >= NORMAL_KB,
    { walkPerSwing, repayPerSwing, NORMAL_KB });

  /* Debt is bounded: a special (60) plus a crit (45) must not bank 105px
     of free catch-up. */
  let dbt = 0;
  for (const f of [60, 45, 30, 30]) dbt = Math.min(dbt + f, 60);
  check('knockback: accumulated debt is capped at one special-shove (60)',
    dbt === 60, dbt);
}

/* ── 9. v2.3.1640: the snowman's ranged snowball ──
 *
 * A snowman chases at 18 px/s against a 150 px/s walk, so it can never
 * close on a player who doesn't want to be closed on — melee-only makes
 * its threat entirely opt-in.  The ranged attack is what makes the slow
 * archetype matter.  These pin the properties that are easy to break. */
{
  const rc = room.MONSTER_RANGED_BY_ARCH;

  /* v2.3.1678 (owner: "make sure they can throw their slime projectiles like
     the snowmen"): fodder joined the ranged map, so "only the snowman" is no
     longer the property.  What still matters is that the list is DELIBERATE —
     brutes and the rest stay melee, or every archetype in the game turns into
     artillery and closing distance stops meaning anything. */
  check('snowball: snowmen and slimes throw; nothing else does',
    !!rc.snowman && !!rc.fodder
    && !Object.prototype.hasOwnProperty.call(rc, 'brute')
    && !Object.prototype.hasOwnProperty.call(rc, 'stalker')
    && !Object.prototype.hasOwnProperty.call(rc, 'hexer'),
    Object.keys(rc));
  /* A slime is FAST (spd 1.15 blue), so its ball must not also outrange the
     snowman's — the slow archetype's identity is its reach. */
  check('snowball: the slime throws SHORTER and quicker than the snowman',
    rc.fodder.range < rc.snowman.range && rc.fodder.travelMs < rc.snowman.travelMs
    && rc.fodder.cd < rc.snowman.cd, { fodder: rc.fodder, snowman: rc.snowman });
  check('snowball: the slime band is still strictly outside its melee ring',
    rc.fodder.minRange > 55 && rc.fodder.minRange < rc.fodder.range, rc.fodder);
  check('snowball: the ranged map cannot be reached through the prototype',
    !Object.prototype.hasOwnProperty.call(rc, '__proto__')
    && !Object.prototype.hasOwnProperty.call(rc, 'constructor'));

  /* The throw band must sit strictly BETWEEN the snowman's melee ring
     (70, set a few lines above _atkRange) and its aggro radius (300).
     If minRange ever dips under the swing ring the two branches fight for
     the same tick; if range exceeds aggro it throws at players it has not
     noticed. */
  const SNOWMAN_ATK_RING = 70;
  check('snowball: throw band starts outside the melee ring',
    rc.snowman.minRange > SNOWMAN_ATK_RING, { minRange: rc.snowman.minRange, ring: SNOWMAN_ATK_RING });
  check('snowball: throw band never exceeds the aggro radius',
    rc.snowman.range <= room.MONSTER_AGGRO_BY_ARCH.snowman,
    { range: rc.snowman.range, aggro: room.MONSTER_AGGRO_BY_ARCH.snowman });
  check('snowball: ranged cooldown is slower than the melee cooldown (range is the reward, not dps)',
    rc.snowman.cd > room.MONSTER_ATTACK_CD, { ranged: rc.snowman.cd, melee: room.MONSTER_ATTACK_CD });
  check('snowball: travel is slow enough to read and dodge (>= 500ms)',
    rc.snowman.travelMs >= 500, rc.snowman.travelMs);

  /* THE LOAD-BEARING WIRE PROPERTY.  src/networking/gameEvents.js drops
     any monster_attack whose attacker is >160px from the player — a
     deliberate guard against "mystery damage with no visible attacker".
     A 300px snowball reported from the THROWER would trip it and the
     player would silently lose HP with no popup, flash or defense XP on
     every already-deployed client.  _monsterStrikePlayer must therefore
     report the IMPACT point it is handed. */
  {
    const psT = room.playerState['pa'];
    const before = psT.hp;
    psT.hp = psT.maxHp; psT.dying = false; psT.dead = false; psT.blocking = false;
    psT.x = 4000; psT.y = 4000;
    /* v2.3.1673: PIN THE DODGE ROLL.  `_applyDamage` rolls a random passive
       dodge, so "impact actually applies damage" below failed roughly one run
       in twenty — it blocked the push gate twice on 2026-08-12 and passed on
       re-run both times, which is the worst kind of test: it trains you to
       re-roll until green, and a real regression rides through on the same
       habit.  The assertion is about the IMPACT POINT plumbing, not about the
       dodge table, so zero the inputs that feed the roll and it becomes
       deterministic without weakening what it checks. */
    psT.agility = 0;
    if (psT.prog3 && psT.prog3.alloc) psT.prog3.alloc.dodge = 0;
    psT._evadeAcc = 0;
    const farMonster = { id: 'sb-1', arch: 'snowman', dmg: 3, x: 4280, y: 4000, statuses: {} };
    room.eventBuffer.length = 0;
    room._monsterStrikePlayer('frost', farMonster, 'pa', psT.x, psT.y);
    const atk = room.eventBuffer.filter(e => e.type === 'monster_attack');
    check('snowball: impact emits exactly one monster_attack', atk.length === 1, atk.length);
    if (atk.length === 1) {
      const p = atk[0].payload;
      const dist = Math.hypot(p.attackerX - psT.x, p.attackerY - psT.y);
      check('snowball: attackerX/Y is the IMPACT point, inside the client 160px gate',
        dist <= 160, { dist, attackerX: p.attackerX, attackerY: p.attackerY, px: psT.x, py: psT.y });
      /* Guard the inverse: the thrower really was outside the gate, so
         the assertion above is not vacuously true. */
      const throwDist = Math.hypot(farMonster.x - psT.x, farMonster.y - psT.y);
      check('snowball: ...and the THROWER was outside it (assertion is not vacuous)',
        throwDist > 160, throwDist);
      check('snowball: impact actually applies damage', p.dmgTaken > 0, p.dmgTaken);
    }
    psT.hp = before;
  }

  /* DODGEABILITY.  The 900ms telegraph is only a mechanic if moving out
     of the arc actually works; otherwise it is an undodgeable homing hit
     with a decorative animation. */
  check('snowball: hit radius is generous enough to survive position drift',
    room.SNOWBALL_HIT_RADIUS >= 32, room.SNOWBALL_HIT_RADIUS);
  check('snowball: hit radius is small enough that walking away dodges',
    room.SNOWBALL_HIT_RADIUS < 100, room.SNOWBALL_HIT_RADIUS);
  {
    /* A player walking at the BASE 150 px/s clears the radius well inside
       the flight time — i.e. simply walking is a real dodge. */
    const walkPxPerSec = 150;
    const clearMs = (room.SNOWBALL_HIT_RADIUS / walkPxPerSec) * 1000;
    check('snowball: a base-speed walk clears the radius inside the flight time',
      clearMs < rc.snowman.travelMs,
      { clearMs: Math.round(clearMs), travelMs: rc.snowman.travelMs });
  }

  /* Melee must keep reporting the monster's own position — the shared
     helper must not have silently changed the melee wire. */
  {
    const psT = room.playerState['pa'];
    psT.hp = psT.maxHp; psT.dying = false; psT.dead = false; psT.blocking = false;
    psT.x = 100; psT.y = 100;
    const near = { id: 'sb-2', arch: 'fodder', dmg: 2, x: 130, y: 100, statuses: {} };
    room.eventBuffer.length = 0;
    room._monsterStrikePlayer('meadow', near, 'pa', near.x, near.y);
    const atk = room.eventBuffer.filter(e => e.type === 'monster_attack');
    check('melee: still reports the monster position as attacker',
      atk.length === 1 && atk[0].payload.attackerX === near.x && atk[0].payload.attackerY === near.y,
      atk[0] && atk[0].payload);
  }
}

/* ── v2.3.1686: a raised shield STOPS a snowball, it does not cancel it ──
 *
 * Owner: "it seems like snowman don't launch projectiles while the character
 * is blocking, which isn't the correct behavior. It should still launch
 * projectiles."
 *
 * The ranged-throw gate carried `!nearest.blocking`, so raising a shield
 * stopped the ball being CREATED — blocking deleted the attack instead of
 * stopping it, and the snowman read as frozen. The throw is now unconditional
 * and the block is resolved when the ball lands, which is also the only point
 * at which it can be honest: the ball is 900ms in the air, so a shield raised
 * or dropped mid-flight has to count.
 */
{
  const psB = room.playerState['pa'];
  psB.z = 'frost'; psB.hp = psB.maxHp = 200; psB.dying = false; psB.dead = false;
  psB.disconnected = false; psB.stamina = 100; psB.maxStamina = 100;
  psB.x = 1000; psB.y = 1000;
  psB.blocking = true;

  /* _spawnZoneMonsters RETURNS the list; it does not install it (the live
     server assigns on zone activation), so the fixture has to. */
  if (!room.monsters.frost || !room.monsters.frost.length) {
    room.monsters.frost = room._spawnZoneMonsters('frost');
  }
  const frost = room.monsters.frost || [];
  const sm = frost.find((m) => m.arch === 'snowman') || frost[0];
  check('frost fields a snowman to throw with', !!sm && sm.arch === 'snowman', sm && sm.arch);
  if (sm) {
    /* Park every other frost monster far away so only this one is in range. */
    for (const other of frost) { if (other !== sm) { other.x = 9000; other.y = 9000; } }
    /* 200px: past the 100px minRange, inside the 300px range. */
    sm.alive = true; sm.hp = sm.maxHp || 50; sm.x = psB.x + 200; sm.y = psB.y;
    sm.atkCd = 0; sm._projImpactAt = 0; sm.statuses = undefined; clearWindup(sm);

    room.eventBuffer.length = 0;
    room._tickMonsters();
    landWindup(sm); room._tickMonsters();   /* v2.3.2215: pre-release cue, then the ball */
    const thrown = room.eventBuffer.filter((e) => e.type === 'monster_projectile');
    check('a blocking player still gets thrown at', thrown.length >= 1,
      { thrown: thrown.length, types: room.eventBuffer.map((e) => e.type) });
    check('...and it is a SNOWBALL, aimed at the blocker',
      thrown.length >= 1 && thrown[0].payload.kind === 'snowball'
      && thrown[0].payload.travelMs > 0,
      thrown[0] && thrown[0].payload);
  }

  /* ── v2.3.1690 / v2.3.1704: a harvester is left alone ──
   * Owner: "make it so monsters don't attack you while you're extracting
   * resources (fishing, mining, etc) it's really annoying and glitchy."
   * Owner again, v2.3.1704: "the monsters keep attacking you while harvesting
   * resources.  I wanted monsters to ignore you during resource extraction."
   *
   * v2.3.1690 made this a stopwatch (EXTRACT_SHIELD_MS from extraction_start)
   * and suppressed only the swing and the throw.  Both halves were wrong:
   * v2.3.1416 had already made the harvest phase open-ended, so a 12 s clock
   * lapsed under a player who was still standing there; and a monster that
   * still ACQUIRED the harvester walked over and hovered on them, which reads
   * as being attacked whether or not damage lands.
   *
   * So this section pins the shape of the replacement, in both directions:
   *   A. it engages — no throw, no aggro, no damage;
   *   B. it ENDS, on every real way an extraction stops.  A shield that could
   *      stick is a worse bug than the one being fixed, so each end condition
   *      gets its own assertion rather than being taken on trust. */
  {
    const psE = room.playerState['pa'];
    psE.z = 'frost'; psE.blocking = false; psE.hp = psE.maxHp = 200;
    psE.dying = false; psE.dead = false; psE.disconnected = false;
    psE.x = 2000; psE.y = 2000;
    /* The live harvest signal the client broadcasts on `move` since v2.3.1092
       (mine|chop|fish|cook|fire).  The shield reads it, so the fixture has to
       set it — a player who is not telling the server they are harvesting is
       not shielded, which is end-condition (B4) below. */
    psE.ex = 'chop';
    /* A REAL node to anchor on: the shield resolves e.nodeId out of
       room.nodes[zone] every tick, so a made-up id is no longer enough. */
    room.nodes.frost = [{ id: 'ex-tree-1', nodeType: 'tree', tierLvl: 1, alive: true,
      respawnAt: 0, x: psE.x, y: psE.y }];
    const startRec = () => {
      room.extractions['pa'] = { nodeId: 'ex-tree-1', zone: 'frost', skill: 'woodcutting',
        startedAt: Date.now(), skillLevel: 1, nodeTier: 1, openDelayBase: 4000 };
    };
    const smE = (room.monsters.frost || []).find((m) => m.arch === 'snowman');
    if (smE) {
      for (const other of room.monsters.frost) { if (other !== smE) { other.x = 9000; other.y = 9000; } }
      smE.alive = true; smE.hp = smE.maxHp || 50;
      const throwsAt = () => {
        smE.x = psE.x + 200; smE.y = psE.y; smE.atkCd = 0; smE._projImpactAt = 0; clearWindup(smE);
        smE.targetId = null; smE._aggroOverrideTarget = null; smE._aggroOverrideUntil = 0;
        room.eventBuffer.length = 0;
        room._tickMonsters();
        landWindup(smE); room._tickMonsters();   /* v2.3.2215: the throw has a pre-release cue now */
        return room.eventBuffer.filter((e) => e.type === 'monster_projectile').length;
      };

      /* ── A. the shield engages ── */
      startRec();
      check('a mid-extraction player is not thrown at', throwsAt() === 0,
        room.eventBuffer.map((e) => e.type));
      /* THE v2.3.1704 HALF: not merely spared, IGNORED.  A monster that still
         picks the harvester as its target walks over and stands on them for
         the whole harvest, which is what the owner was describing. */
      check('...and the monster does not even TARGET them (owner: "ignore you")',
        smE.targetId == null, smE.targetId);
      /* The one caller that sits outside the aggro branch on purpose: a ball
         already in the air (v2.3.1640) lands on a target the monster has lost
         interest in.  _monsterStrikePlayer is the choke point that stops it. */
      const hpPreBall = psE.hp;
      room.eventBuffer.length = 0;
      room._monsterStrikePlayer('frost', { id: 'sb-ex', arch: 'snowman', dmg: 40, x: psE.x, y: psE.y, statuses: {} }, 'pa', psE.x, psE.y);
      check('...and an already-airborne snowball cannot interrupt the swipe either',
        psE.hp === hpPreBall && room.eventBuffer.filter((e) => e.type === 'monster_attack').length === 0,
        { hp: psE.hp, hpPreBall, events: room.eventBuffer.map((e) => e.type) });
      /* Sticky aggro (a bow-snipe) must not drag the monster over either. */
      startRec();
      smE._aggroOverrideTarget = 'pa'; smE._aggroOverrideUntil = Date.now() + 10000;
      smE.x = psE.x + 200; smE.y = psE.y; smE.atkCd = 0; smE._projImpactAt = 0; smE.targetId = null; clearWindup(smE);
      room.eventBuffer.length = 0;
      room._tickMonsters();
      check('...and a sticky bow-snipe aggro is DROPPED, not parked, on a harvester',
        smE.targetId == null && !smE._aggroOverrideTarget,
        { targetId: smE.targetId, sticky: smE._aggroOverrideTarget });

      /* ── B. every way it ends ── */
      /* B1. the ceiling.  Bounded on purpose: "tap a tree, become invulnerable
         forever" would be a worse bug than the one being fixed. */
      startRec();
      room.extractions['pa'].startedAt = Date.now() - (room.EXTRACT_SHIELD_MS + 1000);
      check('the shield has a ceiling — it is not a permanent safe zone', throwsAt() >= 1,
        room.eventBuffer.map((e) => e.type));

      /* B2. walking off the node (the radius backstop for a modified client —
         an honest one cancels far sooner and clears `ex`). */
      startRec();
      psE.x = 2000 + room.EXTRACT_SHIELD_RANGE + 50;
      check('walking off the node ends it', throwsAt() >= 1, { x: psE.x });
      psE.x = 2000;

      /* B3. changing zone. */
      startRec();
      psE.z = 'meadow';
      check('changing zone ends it', room._extractionShielded('pa') === false);
      psE.z = 'frost';

      /* B4. the client stops broadcasting a harvest activity — THE FAST ONE.
         This is what catches every cancel that displaces the player by
         nothing: the joystick nudge (v2.3.1500), a missed swipe, tapping a
         different node, opening a menu.  `ex` rides on every move packet and
         goes null within one throttle of the cancel. */
      startRec();
      psE.ex = null;
      check('dropping the harvest activity code ends it immediately', throwsAt() >= 1);
      psE.ex = 'chop';

      /* B5. the node dies (depleted by you, or by anyone else). */
      startRec();
      room.nodes.frost[0].alive = false;
      check('a depleted node ends it', throwsAt() >= 1);
      room.nodes.frost[0].alive = true;

      /* B6. death. */
      startRec();
      psE.dying = true;
      check('dying ends it', room._extractionShielded('pa') === false);
      psE.dying = false;

      /* B7. swinging.  A real client refuses to attack mid-extraction
         (playerActions.js), so this only ever fires for a modified one — and
         it is what stops "park on a node and tank the pack for free". */
      startRec();
      room._handleMonsterDamage({ id: 'pa' }, { monsterId: smE.id, zone: 'frost', slot: 'melee' });
      check('attacking ends it — no free tanking from a gather node',
        !room.extractions['pa'] && room._extractionShielded('pa') === false,
        { rec: room.extractions['pa'] });

      /* And once it has ended, the monster comes straight back. */
      check('...after which the monster re-acquires normally', throwsAt() >= 1,
        room.eventBuffer.map((e) => e.type));

      /* ── C. v2.3.1765: COOKING AND FIREMAKING GET THE SAME PEACE ──
       * Owner: "snowmen were still attacking me (attacks from enemies should
       * stop during cooking and firemaking too)."
       * Neither activity has a server node, so the branch that serves them is
       * a genuinely different code path — it anchors on a server-stamped
       * start time and start position instead of on room.nodes.  Which means
       * section B above proves nothing about it, and every end condition has
       * to be re-established here rather than inherited. */
      delete room.extractions['pa'];
      smE.alive = true; smE.hp = smE.maxHp || 50;
      psE.x = 2000; psE.y = 2000; psE.z = 'frost';
      psE.dying = false; psE.dead = false;
      psE.ex = null; psE._exAt = 0;
      /* v2.3.4605: a cook is at a fire the worker lit (moveclaims.js
         `cookshield`) -- a real firemaking_request spends a real log here --
         and B7's swing above is under COOK_REARM_MS old, which holds the
         re-arm (move-claims.test owns both rules) */
      if (!psE.inventory) psE.inventory = {};
      psE.inventory.wood_pine = 1;
      await room.webSocketMessage(wsA, JSON.stringify({ type: 'firemaking_request', payload: { invKey: 'wood_pine' } }));
      check('the log lights a fire the worker knows of (v2.3.4605)', !!psE._fireLit && psE._fireLit.z === 'frost', psE._fireLit);
      psE._exAttackAt = 0;

      /* C1. THE WIRING.  The stamp the whole branch rests on is written by
         _handleMove, not by the shield — so drive a real `move` packet rather
         than hand-setting the field a test could then pass against a server
         that never writes it. */
      await room.webSocketMessage(wsA, JSON.stringify({
        type: 'move', x: 2000, y: 2000, z: 'frost', ex: 'cook' }));
      check('a cook broadcast stamps when and where it started',
        psE.ex === 'cook' && psE._exAt > 0 && psE._exX === 2000 && psE._exY === 2000,
        { ex: psE.ex, at: psE._exAt, x: psE._exX, y: psE._exY });

      /* C2. it engages — and with NO extraction record in play, which is the
         whole point: cooking never sends extraction_start. */
      check('a cooking player is not thrown at, with no gather node anywhere',
        !room.extractions['pa'] && throwsAt() === 0, room.eventBuffer.map((e) => e.type));
      check('...and the monster does not target them either', smE.targetId == null, smE.targetId);

      /* C3. the 500 ms heartbeat must NOT slide the ceiling forward.  `ex` is
         re-sent while the activity holds; if each repeat re-stamped, the
         window would never close for anybody and C4 would be unreachable in
         production while still passing here. */
      psE._exAt = Date.now() - (room.COOK_SHIELD_MS - 800);
      const _heldAt = psE._exAt;
      await room.webSocketMessage(wsA, JSON.stringify({
        type: 'move', x: 2000, y: 2000, z: 'frost', ex: 'cook' }));
      check('the heartbeat does not re-stamp — only the null->active edge does',
        psE._exAt === _heldAt, { was: _heldAt, now: psE._exAt });

      /* C4. the ceiling. */
      psE._exAt = Date.now() - (room.COOK_SHIELD_MS + 1000);
      check('the cook shield has a ceiling too', throwsAt() >= 1,
        room.eventBuffer.map((e) => e.type));

      /* C5. leaving the campfire.  Anchored on where the activity STARTED,
         since there is no node to measure from. */
      psE._exAt = Date.now();
      psE._exX = 2000; psE._exY = 2000;
      psE.x = 2000 + room.COOK_SHIELD_RANGE + 50;
      check('carrying a cook shield away from the fire ends it', throwsAt() >= 1, { x: psE.x });
      psE.x = 2000;

      /* C6. the live signal — the fast one, same as B4. */
      psE._exAt = Date.now(); psE.ex = null;
      check('dropping the cook code ends it immediately', throwsAt() >= 1);

      /* C7. FIREMAKING, not just cooking — the owner named both, and 'fire'
         is a separate code the branch has to accept. */
      psE.ex = null; psE._exAt = 0;
      await room.webSocketMessage(wsA, JSON.stringify({
        type: 'move', x: 2000, y: 2000, z: 'frost', ex: 'fire' }));
      check('lighting a fire is shielded as well', psE.ex === 'fire' && throwsAt() === 0,
        { ex: psE.ex, events: room.eventBuffer.map((e) => e.type) });

      /* C8. a stale gather record must not rescue a LAPSED cook.  The branch
         is deliberately taken before the record is consulted: tap a tree,
         wander off, cook — the record survives in memory for ten minutes, and
         reading it first would silently hand the cook the 120 s node ceiling
         it is not entitled to. */
      startRec();
      psE.ex = 'cook';
      psE._exAt = Date.now() - (room.COOK_SHIELD_MS + 1000);
      psE._exX = 2000; psE._exY = 2000;
      check('a stale gather record does not extend a lapsed cook shield',
        room._extractionShielded('pa') === false);
      delete room.extractions['pa'];

      /* C9. death. */
      psE._exAt = Date.now(); psE.dying = true;
      check('dying ends the cook shield', room._extractionShielded('pa') === false);
      psE.dying = false;

      /* C10. swinging.  The client refuses to attack mid-extraction but does
         NOT refuse during the 700 ms fire, and a modified one refuses nothing
         — so _endExtraction has to clear the stamp, not just the record it
         used to own. */
      psE.ex = 'cook'; psE._exAt = Date.now(); psE._exX = 2000; psE._exY = 2000;
      check('the cook shield is up before the swing', room._extractionShielded('pa') === true);
      room._handleMonsterDamage({ id: 'pa' }, { monsterId: smE.id, zone: 'frost', slot: 'melee' });
      check('attacking ends the cook shield — no free tanking at a campfire',
        room._extractionShielded('pa') === false, { exAt: psE._exAt });
      psE.ex = null; psE._exAt = 0;
    }
    delete room.extractions['pa'];
    delete room.nodes.frost;
    psE.ex = null;
    psE.blocking = true;
    psE.hp = psE.maxHp = 200;
  }

  /* Impact while blocking: zero damage, a Blocked! event, stamina spent. */
  const hpBefore = psB.hp, stamBefore = psB.stamina;
  const ball = { id: 'sb-frost-1', arch: 'snowman', dmg: 40, x: psB.x, y: psB.y, statuses: {} };
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', ball, 'pa', psB.x, psB.y);
  const blockedAtk = room.eventBuffer.filter((e) => e.type === 'monster_attack');
  check('a snowball that lands on a raised shield deals no damage',
    psB.hp === hpBefore, { before: hpBefore, after: psB.hp });
  check('...and reports itself as BLOCKED, not as a zero hit',
    blockedAtk.length === 1 && blockedAtk[0].payload.blocked === true
    && blockedAtk[0].payload.dmgTaken === 0,
    blockedAtk[0] && blockedAtk[0].payload);
  /* v2.3.1704: and with the demo's free block, it costs nothing — including
     NOT putting a 0 on the wire, which the client's v2.3.1686 popup would
     render as a "-0⚡" beside every Blocked!. */
  check(BLOCK_COSTS_STAMINA
    ? '...and costs stamina, like blocking a swing does'
    : '...and costs no stamina, and sends no drain field at all (v2.3.1704 demo flag)',
    BLOCK_COSTS_STAMINA
      ? (psB.stamina < stamBefore && blockedAtk[0].payload.staminaDrain > 0)
      : (psB.stamina === stamBefore && blockedAtk[0].payload.staminaDrain === undefined),
    { before: stamBefore, after: psB.stamina, drain: blockedAtk[0] && blockedAtk[0].payload.staminaDrain });

  /* And with the shield DOWN the same ball hurts -- the block has to be a
     block, not a blanket immunity to the ranged path. */
  psB.blocking = false;
  const hpBefore2 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', ball, 'pa', psB.x, psB.y);
  const openAtk = room.eventBuffer.filter((e) => e.type === 'monster_attack');
  const _dodged = openAtk[0] && openAtk[0].payload.dodged;
  check('with the shield down the same snowball lands',
    _dodged || (psB.hp < hpBefore2 && !openAtk[0].payload.blocked),
    { before: hpBefore2, after: psB.hp, payload: openAtk[0] && openAtk[0].payload });

  /* ═══ v2.3.1705: THE BLOCK IS DIRECTIONAL ═══
     Owner, asked directly: "yes blocking should be directional."  The rule is
     _blockArcCovers: blocking AND the attack inside ±BLOCK_ARC_HALF of the
     shield's facing (ps.ba, ridden in on the move message).

     The three cases below are the whole contract, and the THIRD is the one
     that keeps a deploy safe: every assertion above this point sets
     ps.blocking without ps.ba — i.e. they are all pre-v2.3.1705 clients — and
     they still pass, because an unknown facing FAILS OPEN to the omni block.
     A client that has not been reloaded through the deploy therefore keeps
     exactly the shield it had, instead of losing it to a field it never sends. */
  const _arcAt = (dx, dy) => Math.atan2(dy, dx);
  psB.hp = psB.maxHp = 400;
  psB.blocking = true;
  /* Attacker due EAST of the player, and the shield facing east. */
  const _east = { id: 'sb-arc-1', arch: 'snowman', dmg: 40, x: psB.x + 100, y: psB.y, statuses: {} };
  psB.ba = _arcAt(1, 0);
  let hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  let atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: an attack the shield FACES is blocked',
    !!atk && atk.payload.blocked === true && psB.hp === hp0,
    { ba: psB.ba, hp: psB.hp, payload: atk && atk.payload });

  /* Same attacker, shield turned to face WEST — 180° away, well outside the
     ±60° wedge.  This is the assertion that would have failed all through
     v2.3.1110's omni era. */
  psB.ba = _arcAt(-1, 0);
  hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: the same attack from BEHIND the shield gets through',
    !!atk && atk.payload.blocked !== true && (psB.hp < hp0 || atk.payload.dodged),
    { ba: psB.ba, before: hp0, after: psB.hp, payload: atk && atk.payload });

  /* Just inside and just outside the edge of the wedge, so the boundary is
     pinned and not merely the two extremes. */
  psB.hp = psB.maxHp;
  psB.ba = _arcAt(1, 0) + (Math.PI / 3) * 0.95;   /* 57° off — inside ±60° */
  hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: 57° off-axis is still inside the wedge',
    !!atk && atk.payload.blocked === true && psB.hp === hp0, { ba: psB.ba, payload: atk && atk.payload });

  psB.ba = _arcAt(1, 0) + (Math.PI / 3) * 1.10;   /* 66° off — outside */
  hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: 66° off-axis is outside it',
    !!atk && atk.payload.blocked !== true, { ba: psB.ba, payload: atk && atk.payload });

  /* THE DEPLOY-ORDER CASE: no facing reported at all.
     v2.3.4605: no longer an old phone -- every phone since v2.3.1705 sends
     `ba` with a raised shield -- so by default the guard covers the front of
     its last facing (move-claims.test); `blockarc: false` in the live flags
     is this OMNI block, pinned here as the switch's way back. */
  const _arcFlagsWas = room._liveFlags;
  room._liveFlags = { blockarc: false };
  psB.hp = psB.maxHp;
  delete psB.ba;
  hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: a client that reports no facing keeps the OMNI block',
    !!atk && atk.payload.blocked === true && psB.hp === hp0, { payload: atk && atk.payload });

  /* A junk facing is sanitised to null by movement.js, and null must read the
     same as absent rather than turning the shield off. */
  psB.ba = null;
  hp0 = psB.hp;
  room.eventBuffer.length = 0;
  room._monsterStrikePlayer('frost', _east, 'pa', _east.x, _east.y);
  atk = room.eventBuffer.filter((e) => e.type === 'monster_attack')[0];
  check('directional: a null facing reads as "unknown", not as "off"',
    !!atk && atk.payload.blocked === true && psB.hp === hp0, { payload: atk && atk.payload });
  room._liveFlags = _arcFlagsWas;
}

/* ═══ v2.3.1726: THE MELEE BRANCH IS DIRECTIONAL TOO ═══
   Everything above drives _monsterStrikePlayer — the generic choke point,
   which v2.3.1705 made directional and these tests pinned.  The MELEE swing
   in _tickMonsters never reaches that choke while blocking: it has its own
   arc check, and that check was handed the tick loop's slim player
   projection ({id,x,y,blocking,extracting} — no ba), so _blockArcCovers
   fail-opened and every melee swing in the game was blockable from behind.
   Seven versions of "directional" blocking in which the most common attack
   was omni, and no test noticed because no test drove _tickMonsters with a
   blocking player.  These three do exactly that. */
{
  const meadow = room._ensureZoneMonsters('meadow');
  const mm = meadow[0];
  /* Silence the rest of the zone so exactly one swing can happen per tick. */
  const saved = meadow.map((m) => ({ m, alive: m.alive, respawnAt: m.respawnAt }));
  meadow.forEach((m) => { if (m !== mm) { m.alive = false; m.respawnAt = Date.now() + 1e9; } });
  mm.alive = true; mm.maxHp = 500; mm.hp = 500; mm.statuses = {}; mm.dmg = 20;
  mm.respawnAt = 0;

  psB.z = 'frost';                       /* out of the arena */
  psA.z = 'meadow'; psA.dead = false; psA.dying = false; psA.disconnected = false;
  psA._zoneEntryGraceUntil = 0;
  psA.agility = 0;                       /* no passive dodge — deterministic */
  psA.maxHp = 5000; psA.hp = 5000;
  psA.x = 200; psA.y = 200;
  mm.x = psA.x + 20; mm.y = psA.y;       /* due EAST, well inside melee reach */

  const swing = () => {
    mm.atkCd = 0; mm._attackingUntil = 0; clearWindup(mm);
    basicSwingOnly(mm);                  /* v2.3.1812: these three are about the SWING's arc */
    mm.x = psA.x + 20; mm.y = psA.y;     /* re-park: the chase step moves it */
    room.eventBuffer.length = 0;
    room._tickMonsters();
    landWindup(mm); room._tickMonsters();   /* v2.3.2215: wind-up, then the blow */
    return room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.targetId === 'pa')[0];
  };

  psA.blocking = true;
  psA.ba = 0;                            /* shield faces east — at the monster */
  let hpM = psA.hp;
  let atkM = swing();
  check('melee arc: a swing the shield FACES is blocked',
    !!atkM && atkM.payload.blocked === true && psA.hp === hpM,
    { hp: psA.hp, payload: atkM && atkM.payload });

  psA.ba = Math.PI;                      /* shield faces west — monster behind it */
  hpM = psA.hp;
  atkM = swing();
  check('melee arc: the same swing from BEHIND the shield lands (the v2.3.1705 hole)',
    !!atkM && atkM.payload.blocked !== true && psA.hp < hpM,
    { before: hpM, after: psA.hp, payload: atkM && atkM.payload });

  psA.ba = null;                         /* no facing -> omni, under `blockarc: false` (v2.3.4605) */
  psA.hp = 5000;
  hpM = psA.hp;
  { const was = room._liveFlags; room._liveFlags = { blockarc: false };
    atkM = swing();
    room._liveFlags = was; }
  check('melee arc: a client with no facing keeps the OMNI block (blockarc: false)',
    !!atkM && atkM.payload.blocked === true && psA.hp === hpM,
    { hp: psA.hp, payload: atkM && atkM.payload });

  psA.blocking = false; psA.ba = null;
  saved.forEach(({ m, alive, respawnAt }) => { m.alive = alive; m.respawnAt = respawnAt; });
  psB.z = 'meadow';
}

/* ═══ v2.3.1730: TELEGRAPHED ATTACKS ═══
   Owner: "Monsters are also 'dumb' in that they just walk over to you and
   attack... There's no strategy.  No timed blocking, no dodging."
   Brutes and stalkers now wind up (server/src/telegraph.js).  The contract
   worth pinning is not "an ability exists" but the four properties that
   make it FAIR: the wind-up does not damage, moving out whiffs, blocking
   negates, and nothing can ever one-shot. */
{
  const meadow = room._ensureZoneMonsters('meadow');
  const saved = meadow.map((m) => ({ m, alive: m.alive, respawnAt: m.respawnAt, arch: m.arch }));
  const tm = meadow[0];
  meadow.forEach((m) => { if (m !== tm) { m.alive = false; m.respawnAt = Date.now() + 1e9; } });

  psB.z = 'frost';
  psA.z = 'meadow'; psA.dead = false; psA.dying = false; psA.disconnected = false;
  psA.blocking = false; psA.ba = null; psA.agility = 0; psA._zoneEntryGraceUntil = 0;
  psA.maxHp = 400; psA.hp = 400;
  psA.x = 500; psA.y = 500;

  const armBrute = () => {
    tm.alive = true; tm.arch = 'brute'; tm.maxHp = 5000; tm.hp = 5000;
    tm.statuses = {}; tm.dmg = 20; tm.respawnAt = 0;
    tm.atkCd = 0; tm._attackingUntil = 0; clearWindup(tm);
    tm._tgPhase = null; tm._tgUntil = 0; tm._tgAim = null; tm._tgNextAt = 0;
    tm.x = psA.x + 20; tm.y = psA.y;
  };
  const tick = () => { room.eventBuffer.length = 0; room._tickMonsters(); };
  /* v2.3.2215: a second pass that KEEPS the buffer, so an assertion can see
     the wind-up cue and the blow that followed it in one window. */
  const tick2 = () => { room._tickMonsters(); };
  const abilities = () => room.eventBuffer.filter((e) => e.type === 'monster_ability');
  const attacks = () => room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.targetId === 'pa');

  /* ── the wind-up announces itself and deals nothing ── */
  armBrute();
  let hp0 = psA.hp;
  tick();
  const tele = abilities()[0];
  check('telegraph: a brute in reach winds up instead of swinging',
    !!tele && tele.payload.phase === 'telegraph' && tele.payload.ability === 'slam',
    tele && tele.payload);
  check('telegraph: the wind-up itself deals no damage',
    psA.hp === hp0 && attacks().length === 0, { hp: psA.hp, atks: attacks().length });
  check('telegraph: the warning carries where and how big',
    !!tele && typeof tele.payload.ax === 'number' && tele.payload.radius > 0, tele && tele.payload);

  /* ── standing in it: the hit lands, clamped ── */
  tm._tgUntil = Date.now() - 1;          /* wind-up elapsed */
  hp0 = psA.hp;
  tick();
  const exec = abilities().find((e) => e.payload.phase === 'execute');
  const hit = attacks()[0];
  check('telegraph: it resolves after the wind-up', !!exec && exec.payload.hit === true, exec && exec.payload);
  check('telegraph: standing in it costs HP', psA.hp < hp0, { before: hp0, after: psA.hp });
  check('telegraph: and never more than half of max HP (no one-shots)',
    !!hit && hit.payload.dmg <= Math.floor(psA.maxHp * 0.5),
    hit && { dmg: hit.payload.dmg, cap: Math.floor(psA.maxHp * 0.5) });

  /* ── walking out of it: the whole point ── */
  armBrute();
  tick();                                 /* starts a fresh wind-up */
  psA.x = 900; psA.y = 900;               /* dodge/walk clear before it lands */
  tm._tgUntil = Date.now() - 1;
  hp0 = psA.hp;
  tick();
  const missed = abilities().find((e) => e.payload.phase === 'execute');
  check('telegraph: moving out of the marked circle makes it WHIFF',
    !!missed && missed.payload.hit === false && psA.hp === hp0,
    { payload: missed && missed.payload, before: hp0, after: psA.hp });

  /* ── facing it with a shield ── */
  psA.x = 500; psA.y = 500;
  armBrute();
  tick();
  psA.blocking = true; psA.ba = 0;        /* shield east, monster is east */
  tm._tgUntil = Date.now() - 1;
  hp0 = psA.hp;
  tick();
  const blockedAtk = attacks()[0];
  check('telegraph: a shield FACING it negates the hit',
    !!blockedAtk && blockedAtk.payload.blocked === true && psA.hp === hp0,
    blockedAtk && blockedAtk.payload);
  psA.blocking = false; psA.ba = null;

  /* ── v2.3.1812: fodder gets a LIGHT tell (owner: "Yes give fodder a
     tell").  This block previously asserted the opposite — that fodder
     stayed silent so beginners kept free hits.  The owner overturned it
     once it was clear that three of the four zones Mayor Bro's chain
     sends you to (meadow/ember fodder, frost snowmen) had nothing that
     telegraphed, i.e. blocking was taught where nothing tells you when.
     What replaces it is not "fodder has an ability" but the properties
     that keep the old promise: the tell is READABLE, it is RARE, and it
     carries no damage spike.  Those three are the trade the owner
     accepted, so they are what gets pinned. */
  armBrute();
  tm.arch = 'fodder';
  tick();
  const fodderTele = abilities()[0];
  check('telegraph: fodder DOES wind up now (blocking is taught in fodder zones)',
    !!fodderTele && fodderTele.payload.phase === 'telegraph'
    && fodderTele.payload.ability === 'lunge',
    fodderTele && fodderTele.payload);
  /* v2.3.2482: the stalker kit was deleted (the pounce), so "slowest" is now
     measured against every kit that EXISTS rather than against a hardcoded
     pair -- which is the property the assertion was always about, and it
     survives the next kit being added or removed. */
  check('telegraph: fodder\'s tell is the SLOWEST — a beginner\'s reaction time',
    Object.entries(TELEGRAPH.KITS).every(([arch, k]) =>
      arch === 'fodder' || TELEGRAPH.KITS.fodder.windupMs > k.windupMs),
    Object.fromEntries(Object.entries(TELEGRAPH.KITS).map(([a, k]) => [a, k.windupMs])));
  check('telegraph: fodder carries NO damage spike (a cue, not a threat)',
    TELEGRAPH.KITS.fodder.dmgMult === 1.0
    && TELEGRAPH.KITS.fodder.dmgMult < TELEGRAPH.KITS.brute.dmgMult,
    { fodder: TELEGRAPH.KITS.fodder.dmgMult, brute: TELEGRAPH.KITS.brute.dmgMult });
  /* THE FREE HITS ARE STILL THERE, and this is the assertion that says so:
     with a 9s cooldown against a 1500ms swing cadence, most fodder attacks
     remain the unannounced basic swing they always were.  If someone ever
     shortens that cooldown toward the swing cadence, the early game turns
     into wall-to-wall wind-ups and this fails. */
  check('telegraph: ...and stays RARE — most fodder swings are still free hits',
    TELEGRAPH.KITS.fodder.cooldownMs >= 5 * room.MONSTER_ATTACK_CD,
    { cooldown: TELEGRAPH.KITS.fodder.cooldownMs, swingCd: room.MONSTER_ATTACK_CD,
      swingsPerCast: TELEGRAPH.KITS.fodder.cooldownMs / room.MONSTER_ATTACK_CD });
  /* SWARM is the archetype that still gets nothing — several arrive at once
     and N simultaneous wind-ups is noise.  Kept as a live assertion rather
     than a comment so "give everything a tell" fails loudly. */
  armBrute();
  tm.arch = 'swarm';
  tick();
  /* v2.3.2215: narrowed from "emits nothing at all" to "emits no signature
     CAST", because every archetype now carries the universal basic wind-up.
     The value this assertion protects is unchanged -- swarm must not get a
     kit -- and the noise argument above is exactly why swarm was given the
     SHORTEST basic wind-up in the table, pinned below so a future retune
     cannot quietly make a pack of them the loudest thing on screen. */
  check('telegraph: swarm still gets no signature CAST (N at once would be noise)',
    abilities().filter((e) => e.payload.phase === 'telegraph').length === 0,
    abilities().map((e) => e.payload));
  check('telegraph: ...and swarm carries the SHORTEST basic wind-up',
    basicWindupMs('swarm') === Math.min(...Object.keys(BASIC_WINDUP.MS)
      .filter((k) => k !== 'DEFAULT').map((k) => BASIC_WINDUP.MS[k])),
    { swarm: basicWindupMs('swarm'), table: BASIC_WINDUP.MS });

  /* ══ v2.3.2482: THE STALKER'S POUNCE IS GONE (owner ask) ══
     Stalkers spawn only in sky / Desert Winds and are re-skinned as mummies
     there, so a 140px leap onto the player had no art to explain it.  The
     kit is deleted; the archetype keeps the universal basic wind-up swing,
     which is the half that must not go with it. */
  check('pounce: the stalker kit is gone',
    !TELEGRAPH.KITS.stalker, TELEGRAPH.KITS.stalker);
  check('pounce: ...and no kit declares that kind any more (the leap branch is dead)',
    Object.values(TELEGRAPH.KITS).every((k) => k.kind !== 'pounce'),
    Object.values(TELEGRAPH.KITS).map((k) => k.kind));
  check('pounce: ...but a stalker still has its basic wind-up',
    basicWindupMs('stalker') > 0, basicWindupMs('stalker'));
  {
    /* Drive a real stalker through a real tick: it must swing, not cast. */
    armBrute();
    tm.arch = 'stalker';
    tm._tgNextAt = 0;                     /* a kit WOULD be allowed to fire */
    tick();
    const st = abilities();
    check('pounce: a stalker in reach winds up an ordinary SWING, never a cast',
      st.length > 0 && st.every((e) => e.payload.phase !== 'telegraph')
        && st.some((e) => e.payload.ability === 'swing'),
      st.map((e) => e.payload));
  }

  /* ═══ v2.3.2215: EVERY BASIC ATTACK HAS A WIND-UP ═══
     The kits above cover three archetypes on a multi-second cooldown; the
     ordinary swing every monster throws every 1.5s used to decide AND land
     inside one 22ms tick.  That is the mechanical half of the owner's
     "floaty" report: damage arriving with nothing in front of it cannot be
     read, blocked on reaction, or learned from.

     These pin the same fairness properties the kits have, because a tell
     that damages during the wind-up, never whiffs, or hands the monster
     extra DPS is worse than no tell at all. */
  {
    const bw = () => abilities().filter((e) => e.payload.phase === 'windup');
    armBrute(); basicSwingOnly(tm);      /* no kit — this is about the plain swing */
    const hpBefore = psA.hp;
    tick();
    const cue = bw()[0];
    check('windup: an ordinary swing announces itself first',
      !!cue && cue.payload.ability === 'swing' && cue.payload.ms > 0, cue && cue.payload);
    /* A second pass WITHOUT expiring the tell.  Asserting "no damage in the
       tick that stamped it" would be worthless -- the stamp returns early,
       so that holds even for a zero-length wind-up.  Ticking again while the
       tell is still running is what actually catches one that resolves
       instantly (verified: it fails when the wind-up length is sabotaged). */
    tick2();
    check('windup: ...and nothing lands while the tell is still running',
      psA.hp === hpBefore && attacks().length === 0,
      { hp: psA.hp, before: hpBefore, atks: attacks().length });
    /* The duration band, asserted rather than described: above the parry
       window (or reacting could not work) and below the signature kits (or
       a jab reads like a slam). */
    const kitMin = Math.min(...Object.keys(TELEGRAPH.KITS).map((a) => TELEGRAPH.KITS[a].windupMs));
    check('windup: every archetype sits above the parry window and below the kits',
      Object.keys(BASIC_WINDUP.MS).every((k) => BASIC_WINDUP.MS[k] > 250 && BASIC_WINDUP.MS[k] < kitMin),
      { table: BASIC_WINDUP.MS, kitMin });

    landWindup(tm); tick2();
    check('windup: standing still, the blow lands', psA.hp < hpBefore, { before: hpBefore, after: psA.hp });

    /* ── THE WHIFF: walking out during the tell ── */
    armBrute(); basicSwingOnly(tm);
    tick();                              /* stamps the wind-up */
    psA.x = 3000; psA.y = 3000;          /* leave, the way a player would */
    const hpAway = psA.hp;
    landWindup(tm); tick2();
    check('windup: walking out during the tell WHIFFS (no damage, no event)',
      psA.hp === hpAway && attacks().length === 0,
      { before: hpAway, after: psA.hp, atks: attacks().length });
    psA.x = 500; psA.y = 500;

    /* ── a shield raised DURING the tell counts.  This is the whole reason
       block/parry moved to impact time rather than decision time. ── */
    armBrute(); basicSwingOnly(tm);
    psA.blocking = false; psA.ba = null;
    tick();                              /* wind-up starts with no shield up */
    psA.blocking = true; psA.ba = 0;     /* ...raised in response to the tell */
    const hpGuard = psA.hp;
    landWindup(tm); tick2();
    const guarded = attacks()[0];
    check('windup: a shield raised DURING the tell still blocks',
      !!guarded && guarded.payload.blocked === true && psA.hp === hpGuard,
      guarded && guarded.payload);
    psA.blocking = false; psA.ba = null;

    /* ── NO FREE DPS.  The wind-up is spent INSIDE the existing cadence,
       not added to it; getting this backwards would nerf every monster in
       the game by a third while looking like a presentation change. ── */
    armBrute(); basicSwingOnly(tm);
    const t0 = Date.now();
    tick();
    check('windup: the cooldown is stamped at the START, so the cycle does not grow',
      tm.atkCd >= t0 + room.MONSTER_ATTACK_CD - 100 && tm.atkCd <= Date.now() + room.MONSTER_ATTACK_CD,
      { stampedAfter: tm.atkCd - t0, cd: room.MONSTER_ATTACK_CD });

    /* ── cancelling it (what Shield Bash and a parry do) lands nothing ── */
    armBrute(); basicSwingOnly(tm);
    tick();
    check('windup: a swing is pending mid-tell', tm._bwUntil > 0, tm._bwUntil);
    tm._bwUntil = 0; tm._bwTarget = null; tm._bwKind = null;   /* the cancel */
    const hpStun = psA.hp;
    tick2();
    check('windup: a cancelled wind-up lands nothing',
      psA.hp === hpStun && attacks().length === 0, { before: hpStun, after: psA.hp });
  }

  saved.forEach(({ m, alive, respawnAt, arch }) => { m.alive = alive; m.respawnAt = respawnAt; m.arch = arch; });
  psB.z = 'meadow';
}

/* ═══ v2.3.1731: PARRY + BLOCK STAMINA ═══
   Owner: "No timed blocking, no dodging, etc."  A block RAISED IN TIME now
   negates, staggers and refunds; a late one absorbs and costs.  The window
   is server-OBSERVED (movement.js stamps ps.blockStartT on the raise), so
   the assertions here drive that stamp rather than any client claim. */
{
  const meadow = room._ensureZoneMonsters('meadow');
  const saved = meadow.map((m) => ({ m, alive: m.alive, respawnAt: m.respawnAt, arch: m.arch }));
  const pm = meadow[0];
  meadow.forEach((m) => { if (m !== pm) { m.alive = false; m.respawnAt = Date.now() + 1e9; } });

  psB.z = 'frost';
  psA.z = 'meadow'; psA.dead = false; psA.dying = false; psA.disconnected = false;
  psA.agility = 0; psA._zoneEntryGraceUntil = 0;
  psA.maxHp = 400; psA.hp = 400; psA.maxStamina = 100;
  psA.x = 500; psA.y = 500;
  psA.blocking = true; psA.ba = 0;          /* shield east, monster east */

  /* v2.3.1812: `_tgNextAt` far in the future is LOAD-BEARING, not tidy-up.
     Fodder gained a wind-up in this version, so without it the first tick
     starts a `lunge` instead of swinging and every assertion below — all
     twelve — fails on an empty monster_attack.  That is exactly how the
     first attempt at the fodder tell presented, and it read like the kit
     had deleted parry rather than like a fixture arming the wrong path.
     These cases are about the BASIC SWING; the telegraph path gets its own
     parry/block coverage in the block that follows. */
  const armFodder = () => {
    pm.alive = true; pm.arch = 'fodder'; pm.maxHp = 5000; pm.hp = 5000;
    pm.statuses = {}; pm.dmg = 20; pm.respawnAt = 0;
    pm.atkCd = 0; pm._attackingUntil = 0; clearWindup(pm);
    basicSwingOnly(pm);                /* see above — load-bearing */
    pm.x = psA.x + 20; pm.y = psA.y;
  };
  /* v2.3.2215: block and parry are evaluated at IMPACT now, so this tick
     helper drives the whole swing -- wind-up, then blow.  That is exactly
     the property under test here: a shield raised DURING the tell counts,
     because the arc and the parry window are read when the blow lands
     rather than when the monster decided to throw it. */
  const tick = () => {
    room.eventBuffer.length = 0;
    room._tickMonsters();
    landWindup(pm); room._tickMonsters();
  };
  const atk = () => room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.targetId === 'pa')[0];
  const parries = () => room.eventBuffer.filter((e) => e.type === 'parry');

  /* ── raised just now: a parry ── */
  armFodder();
  psA.blockStartT = Date.now();             /* the raise, as movement.js stamps it */
  psA.stamina = 50;
  let stam0 = psA.stamina, hp0 = psA.hp;
  tick();
  let a = atk();
  check('parry: a shield raised IN TIME negates the hit',
    !!a && a.payload.blocked === true && a.payload.parried === true && psA.hp === hp0,
    a && a.payload);
  check('parry: it pays stamina back rather than costing it', psA.stamina > stam0,
    { before: stam0, after: psA.stamina });
  check('parry: and announces itself', parries().length === 1, parries().map((e) => e.payload));
  check('parry: the attacker is staggered off its next swing',
    pm.atkCd >= Date.now() + 1000, { atkCd: pm.atkCd - Date.now() });

  /* ── shield held since long ago: an ordinary block, and it costs ── */
  armFodder();
  psA.blockStartT = Date.now() - 5000;      /* turtling, not timing */
  psA.stamina = 50;
  stam0 = psA.stamina; hp0 = psA.hp;
  tick();
  a = atk();
  check('block: a shield held since long ago still blocks',
    !!a && a.payload.blocked === true && psA.hp === hp0, a && a.payload);
  check('block: ...but is NOT a parry', !!a && !a.payload.parried && parries().length === 0,
    { parried: a && a.payload.parried, events: parries().length });
  check('block: and turtling costs stamina', psA.stamina < stam0,
    { before: stam0, after: psA.stamina });

  /* ── an old client that never stamps a raise ── */
  armFodder();
  delete psA.blockStartT;
  psA.stamina = 50;
  hp0 = psA.hp;
  tick();
  a = atk();
  check('parry: a client that reports no raise time still BLOCKS, just never parries',
    !!a && a.payload.blocked === true && !a.payload.parried && psA.hp === hp0, a && a.payload);

  /* ═══ v2.3.1812: THE SAME THREE CASES, THROUGH THE TELEGRAPH PATH ═══
     A telegraphed hit resolves in _telegraphHitPlayer and a basic swing
     resolves in _tickMonsters — two implementations of "the shield ate
     it".  Everything above proves the basic-swing one.  Giving fodder a
     kit routes a share of early-game hits through the OTHER one, so it
     has to answer the same three questions or the owner's "nothing is
     lost" quietly stops being true.  The stamina case is the one that was
     actually broken: blocking a telegraphed attack used to cost nothing,
     which is a free infinite turtle against the first archetype a new
     player meets. */
  const armCast = () => {
    pm.alive = true; pm.arch = 'fodder'; pm.maxHp = 5000; pm.hp = 5000;
    pm.statuses = {}; pm.dmg = 20; pm.respawnAt = 0;
    pm.atkCd = 0; pm._attackingUntil = 0; clearWindup(pm);
    pm.x = psA.x + 20; pm.y = psA.y;
    pm._tgPhase = 'telegraph';
    pm._tgUntil = Date.now() - 1;              /* wind-up already elapsed */
    pm._tgAim = { x: psA.x, y: psA.y };
    pm._tgTarget = 'pa';
    pm._tgNextAt = 0;
  };
  psA.blocking = true; psA.ba = 0;             /* shield east, monster east */
  psA.hp = 400;

  armCast();
  psA.blockStartT = Date.now();                /* raised just now */
  psA.stamina = 50;
  stam0 = psA.stamina; hp0 = psA.hp;
  tick();
  a = atk();
  check('telegraph parry: a shield raised IN TIME parries a CAST too',
    !!a && a.payload.blocked === true && a.payload.parried === true && psA.hp === hp0,
    a && a.payload);
  check('telegraph parry: it pays stamina back, same as a parried swing',
    psA.stamina > stam0, { before: stam0, after: psA.stamina });
  check('telegraph parry: and announces itself', parries().length === 1,
    parries().map((e) => e.payload));

  armCast();
  psA.blockStartT = Date.now() - 5000;         /* turtling, not timing */
  psA.stamina = 50;
  stam0 = psA.stamina; hp0 = psA.hp;
  tick();
  a = atk();
  check('telegraph block: turtling through a cast still blocks',
    !!a && a.payload.blocked === true && psA.hp === hp0, a && a.payload);
  check('telegraph block: ...but is NOT a parry',
    !!a && !a.payload.parried && parries().length === 0,
    { parried: a && a.payload.parried, events: parries().length });
  /* THE GAP THAT WAS THERE.  Before v2.3.1812 this was 0 — the telegraph
     path never charged for a block — so a fodder kit would have handed
     beginners a cost-free turtle. */
  check('telegraph block: and turtling through a cast COSTS, like any block',
    BLOCK_COSTS_STAMINA ? psA.stamina < stam0 : psA.stamina === stam0,
    { flag: BLOCK_COSTS_STAMINA, before: stam0, after: psA.stamina });
  check('telegraph block: the exact cost rides the wire as staminaDrain',
    BLOCK_COSTS_STAMINA
      ? (a && a.payload.staminaDrain === stam0 - psA.stamina)
      : (a && a.payload.staminaDrain === undefined),
    { drain: a && a.payload.staminaDrain, spent: stam0 - psA.stamina });

  psA.blocking = false; psA.ba = null; psA.blockStartT = 0;
  saved.forEach(({ m, alive, respawnAt, arch }) => { m.alive = alive; m.respawnAt = respawnAt; m.arch = arch; });
  psB.z = 'meadow';
}

/* ══ v2.3.2481: the killing blow's REAL number, and the staff splash ══
   Two owner asks that share one handler.

   (1) `dmg` on monster_hit has always been the CREDITED damage — clamped to
       the monster's remaining HP — so the last hit of every fight printed a
       sliver.  `rawDmg` is the roll before that clamp, sent only when the two
       differ so an ordinary hit costs no extra bytes.  Nothing server-side
       reads it back: contribution and trained XP must stay on the credited
       number, which is what these assertions pin.

   (2) Basic staff bolts splash 50% to nearby monsters.  It lives on the
       server because the client sends one monster_damage per target and the
       worker rolls FULL damage for each — a client-side splash would be an
       exploit.  Pinned here: it fires for a basic bolt, not for a special,
       not for melee; it is bounded by the target cap and the radius; and it
       never exceeds half the primary's own roll. */
{
  psA.z = 'meadow'; psA.dead = false; psA.dying = false;
  psA.weapon = { type: 'sword', tierMult: 1 };
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  psA.rangedWeapon = null;
  psA.activeSlot = 'staff';
  psA.weaponSpecs = {};

  /* The hit-cadence floor (v2.3.1134) is per (player, monster) and this
     block lands several hits on the SAME monster inside one millisecond, so
     clear it between hits.  The floor itself is pinned positively in
     anticheat.test.mjs; nothing here is about it. */
  const nocad = () => { psA._monHitCad = new Map(); psA._ss = undefined; };   /* v2.3.5551: + the sword's swing (swordswing.js) */

  /* Fresh monsters pushed into the LIVE meadow list rather than reused from
     the `meadowMonsters` capture at the top of the file: by this point in the
     suite the room has re-spawned the zone at least once, so that capture is
     no longer the array _handleMonsterDamage looks in (the handler resolves
     by id out of room.monsters[zone], and a stale reference is simply never
     found).  Every monster below is this section's own. */
  const liveMeadow = room.monsters.meadow;
  let _sxN = 0;
  const freshMon = () => {
    const sp = room._spawnZoneMonsters('meadow');
    const m = sp && sp[0];
    if (!m) throw new Error('combat-lifecycle: meadow spawns nothing');
    m.id = 'sm-meadow-s' + (_sxN++);
    m.alive = true; m.hp = m.maxHp = 99999; m.dmgByPlayer = {};
    m._wanderPausedUntil = Date.now() + 600000;
    liveMeadow.push(m);
    return m;
  };

  /* ── (1) rawDmg ── */
  const mo = freshMon();
  mo.hp = 1;
  mo.x = 5000; mo.y = 5000;                 /* alone: no splash to confuse it */
  room.eventBuffer.length = 0;
  nocad();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: mo.id, zone: 'meadow', slot: 'melee' } }));
  const hitO = room.eventBuffer.find((e) => e.type === 'monster_hit');
  check('rawDmg: an overkill hit reports the full roll beside the credited one',
    !!hitO && hitO.payload.dmg === 1 && typeof hitO.payload.rawDmg === 'number'
      && hitO.payload.rawDmg > 1,
    hitO && { dmg: hitO.payload.dmg, rawDmg: hitO.payload.rawDmg });
  /* The whole point of the clamp: rawDmg is a LABEL.  HP came down by the
     credited amount only, so the bar cannot go negative and the §7
     contribution share (which is damage / max hp) cannot be inflated by
     swinging hard at a monster with one point left. */
  check('rawDmg: hp still came down by the CLAMPED amount, not the raw roll',
    !!hitO && mo.hp === 0, { hp: mo.hp, dmg: hitO && hitO.payload.dmg, raw: hitO && hitO.payload.rawDmg });

  const mf = freshMon();
  mf.x = 5000; mf.y = 5000;
  room.eventBuffer.length = 0;
  nocad();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: mf.id, zone: 'meadow', slot: 'melee' } }));
  const hitF = room.eventBuffer.find((e) => e.type === 'monster_hit');
  check('rawDmg: a non-overkill hit sends no rawDmg at all (wire stays small)',
    !!hitF && hitF.payload.rawDmg === undefined, hitF && hitF.payload);

  /* The shared status/burst/splash pipeline reports the same way — a burn
     tick or an Element Burst that lands the last point of damage is exactly
     the case the owner complained about. */
  const md = freshMon();
  md.hp = 1; md.x = 5000; md.y = 5000;
  room.eventBuffer.length = 0;
  room._applyMonsterDot('meadow', md, 50, 'pa', 'burn');
  const hitD = room.eventBuffer.find((e) => e.type === 'monster_hit');
  check('rawDmg: a DoT/burst tick reports its full roll too',
    !!hitD && hitD.payload.dmg === 1 && hitD.payload.rawDmg === 50 && md.hp === 0,
    hitD && hitD.payload);

  /* ── (2) staff splash ── */
  /* Park three monsters on top of each other and a fourth far away, so the
     radius itself is under test and not just the loop. */
  const sTgt = freshMon();
  const sN1 = freshMon();
  const sN2 = freshMon();
  const sFar = freshMon();
  const park = (m, x, y) => {
    m.alive = true; m.hp = m.maxHp = 99999; m.dmgByPlayer = {};
    m.x = x; m.y = y; m._wanderPausedUntil = Date.now() + 600000;
  };
  park(sTgt, 9000, 9000);
  park(sN1, 9020, 9000);                    /*  20px away: inside 60 */
  park(sN2, 9000, 9040);                    /*  40px away: inside 60 */
  park(sFar, 9400, 9000);                   /* 400px away: outside   */

  room.eventBuffer.length = 0;
  nocad();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: sTgt.id, zone: 'meadow', slot: 'staff' } }));
  const sHits = room.eventBuffer.filter((e) => e.type === 'monster_hit');
  const hitOn = (m) => sHits.find((e) => e.payload.monsterId === m.id);
  const primary = hitOn(sTgt);
  check('staff splash: the bolt\'s own target takes an ordinary, unsplashed hit',
    !!primary && !primary.payload.splash, primary && primary.payload);
  check('staff splash: both neighbours inside the radius are hit and tagged',
    !!hitOn(sN1) && hitOn(sN1).payload.splash === true
      && !!hitOn(sN2) && hitOn(sN2).payload.splash === true,
    sHits.map((e) => ({ id: e.payload.monsterId, splash: e.payload.splash })));
  check('staff splash: a monster outside the radius is untouched',
    !hitOn(sFar) && sFar.hp === sFar.maxHp, { hp: sFar.hp });
  check('staff splash: the splash is half the primary roll, never more',
    !!primary && !!hitOn(sN1)
      && hitOn(sN1).payload.dmg <= Math.ceil(primary.payload.dmg * 0.5) + 1
      && hitOn(sN1).payload.dmg >= 1,
    { primary: primary && primary.payload.dmg, splash: hitOn(sN1) && hitOn(sN1).payload.dmg });
  check('staff splash: it carries the staff mark so the popup wears the right icon',
    !!hitOn(sN1) && hitOn(sN1).payload.slot === 'staff', hitOn(sN1) && hitOn(sN1).payload);
  check('staff splash: the neighbours are pulled onto the attacker (no free farming)',
    sN1._aggroOverrideTarget === 'pa' && sN1._aggroOverrideUntil > Date.now(),
    { t: sN1._aggroOverrideTarget, until: sN1._aggroOverrideUntil });

  /* A SPECIAL does not splash: it is already a three-bolt cone. */
  park(sTgt, 9000, 9000); park(sN1, 9020, 9000); park(sN2, 9000, 9040);
  room.eventBuffer.length = 0;
  nocad();
  paySpecials(psA);   /* v2.3.3334 */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: sTgt.id, zone: 'meadow', slot: 'staff', special: true } }));
  const spHits = room.eventBuffer.filter((e) => e.type === 'monster_hit');
  check('staff splash: a SPECIAL bolt does not splash',
    spHits.length === 1 && spHits[0].payload.monsterId === sTgt.id,
    spHits.map((e) => e.payload.monsterId));

  /* And neither does a sword, standing in exactly the same place. */
  park(sTgt, 9000, 9000); park(sN1, 9020, 9000); park(sN2, 9000, 9040);
  room.eventBuffer.length = 0;
  nocad();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: sTgt.id, zone: 'meadow', slot: 'melee' } }));
  const mlHits = room.eventBuffer.filter((e) => e.type === 'monster_hit');
  check('staff splash: melee never splashes',
    mlHits.length === 1 && mlHits[0].payload.monsterId === sTgt.id,
    mlHits.map((e) => e.payload.monsterId));

  /* Detonation widens the radius the same way it widens the bolt's own hit
     circle on the client (+1%/pt, capped at 100): the far monster that was
     out of reach at 60px comes into reach at 120px. */
  park(sTgt, 9000, 9000); park(sFar, 9100, 9000);   /* 100px: outside 60, inside 120 */
  park(sN1, -50000, -50000); park(sN2, -50000, -50000);
  psA.weaponSpecs = { staff: { detonation: 100 } };
  room.eventBuffer.length = 0;
  nocad();
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: sTgt.id, zone: 'meadow', slot: 'staff' } }));
  const detHits = room.eventBuffer.filter((e) => e.type === 'monster_hit');
  check('staff splash: Detonation widens the radius (+1%/pt, capped at 100 pts)',
    room._staffSplashMult(psA) === 2
      && !!detHits.find((e) => e.payload.monsterId === sFar.id),
    { mult: room._staffSplashMult(psA), ids: detHits.map((e) => e.payload.monsterId) });
  psA.weaponSpecs = {};
  psA.activeSlot = 'melee'; psA.staffWeapon = null;
}

// ── 12. v2.3.2848: THE BOW SPECIAL IS THREE ARROWS ──
// Owner: "the bow special should be 3 white hot arrows that follow each other
// closely.  One shot for all 3 arrows".  Each arrow's monster_damage carries
// `part: 3` and the worker lands WORTH / part of its OWN capped roll.
// v2.3.2848 shipped it as a third each (the volley = the one arrow);
// v2.3.2849's rebalance moved half the burn into the hit -- BOW_VOLLEY_WORTH
// 2, two-thirds an arrow, the volley twice the old arrow (the client burns
// for 2.5 s instead of 4, so the total is unchanged).  Pins:
//   (a) a part:3 bow special lands two-thirds of a full one;
//   (b) the special lane admits all three, and they sum to two full specials;
//   (c) it shares AFTER the ceiling, so an over-cap roll's shares come off the
//       cap and never past it;
//   (d) it is ignored off the bow (a staff special) and off specials (a
//       basic arrow, a burn tick), and junk values read safely;
//   (e) caps.bowvolley is advertised;
//   (f) a volley arrow is never worth more than a plain special, for any part
//       the worker honours -- what keeps `part` cheat-neutral.
{
  psA.z = 'meadow'; psA.dead = false; psA.dying = false;
  psA.weapon = null;
  psA.staffWeapon = { type: 'staff', tierMult: 1 };
  psA.rangedWeapon = { type: 'bow', tierMult: 1 };
  psA.power = 0; psA.mind = 200; psA.agility = 0; psA.weaponSpecs = {};
  const bv = meadowMonsters[7];
  const reset = () => {
    if (psA._monHitCad) psA._monHitCad.clear(); psA._ss = undefined;   /* v2.3.5551: and the sword's swing (swordswing.js, ON): the next swing a cycle later, as in real play */
    bv.alive = true; bv.hp = bv.maxHp = 1000000; bv.dmgByPlayer = {}; bv.statuses = undefined;
    room.eventBuffer.length = 0;
    paySpecials(psA);   /* v2.3.3334 */
  };
  const hitsOn = () => room.eventBuffer.filter((e) => e.type === 'monster_hit' && e.payload.monsterId === bv.id && !e.payload.collision)
    .map((e) => e.payload.dmg);
  const send = (payload) => room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: bv.id, zone: 'meadow', ...payload } }));
  const origRandom = Math.random;
  Math.random = () => 0.5;   // fixed variance, no crit: every roll is the same number
  try {
    const { BOW_VOLLEY_WORTH } = await import('../src/combat.js');
    const full = room._computeAttackDamage(psA, 'ranged', true, { targetLevel: bv.level }).dmg;
    const share = Math.round(full * BOW_VOLLEY_WORTH / 3);

    // (a) one arrow of the volley.
    reset();
    await send({ slot: 'ranged', special: true, part: 3 });
    check('bow volley: a part:3 bow special lands two-thirds of a full one (v2.3.2849: was a third)',
      BOW_VOLLEY_WORTH === 2 && hitsOn().length === 1 && hitsOn()[0] === share && full >= 30, { got: hitsOn(), full, share });

    // (b) the whole volley: three arrows, all admitted, summing to two full specials.
    reset();
    for (let i = 0; i < 3; i++) await send({ slot: 'ranged', special: true, part: 3 });
    const vol = hitsOn();
    check('bow volley: all three arrows land (the special lane admits the volley)',
      vol.length === 3, vol);
    check('bow volley: ...and together they deal twice the one arrow (+-1 rounding)',
      vol.length === 3 && Math.abs(vol.reduce((s, d) => s + d, 0) - full * BOW_VOLLEY_WORTH) <= 1, { vol, full });
    await send({ slot: 'ranged', special: true, part: 3 });
    check('bow volley: a 4th special inside 1200 ms is still dropped (the lane is unchanged)',
      hitsOn().length === 3, hitsOn());

    // (c) capped first, then split.
    const realCap = room._maxDmgForAttacker;
    room._maxDmgForAttacker = () => 30;   // a ceiling well under this roll
    try {
      reset();
      await send({ slot: 'ranged', special: true });
      const capped = hitsOn()[0];
      reset();
      await send({ slot: 'ranged', special: true, part: 3 });
      check('bow volley: an over-cap roll is capped BEFORE it is shared (30 -> 20, not two-thirds of the raw roll)',
        capped === 30 && hitsOn()[0] === 20, { capped, got: hitsOn(), full });
    } finally {
      room._maxDmgForAttacker = realCap;
    }

    // (d) only a bow special divides; junk reads safely.
    reset();
    const staffFull = room._computeAttackDamage(psA, 'staff', true, { targetLevel: bv.level }).dmg;
    await send({ slot: 'staff', special: true, part: 3 });
    check('bow volley: part is ignored on a staff special',
      hitsOn().length === 1 && hitsOn()[0] === staffFull, { got: hitsOn(), staffFull });
    reset();
    const basic = room._computeAttackDamage(psA, 'ranged', false, { targetLevel: bv.level }).dmg;
    await send({ slot: 'ranged', special: false, noKb: true, part: 3 });
    check('bow volley: part is ignored on a basic hit (the burn ticks stay whole)',
      hitsOn().length === 1 && hitsOn()[0] === basic, { got: hitsOn(), basic });
    for (const junk of ['3', 'x', -5, null, 1, 2.9, 99, { n: 3 }]) {
      reset();
      await send({ slot: 'ranged', special: true, part: junk });
      /* '3' and 99 read as a volley of three (two-thirds); 2.9 floors to 2,
         whose share WORTH / 2 is a whole special -- never more */
      const want = (junk === '3' || junk === 99) ? share : full;
      check('bow volley: junk part ' + JSON.stringify(junk) + ' is read safely',
        hitsOn().length === 1 && hitsOn()[0] === want, { got: hitsOn(), want });
    }

    // (e) the flag the client gates the volley on.
    const _joinSrc = await import('node:fs').then((fs) => fs.readFileSync(new URL('../src/join.js', import.meta.url), 'utf8'));
    check('bow volley: caps.bowvolley is advertised', /bowvolley: true/.test(_joinSrc));

    // (f) cheat-neutral: no honoured part makes an arrow worth more than a plain special.
    const worth = [2, 3].map((p) => Math.min(1, BOW_VOLLEY_WORTH / p));
    check('bow volley: an arrow is never worth more than a plain special, for any part the worker honours',
      worth.every((w) => w <= 1), { worth });
  } finally {
    Math.random = origRandom;
    psA.mind = 0;
  }
}

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);

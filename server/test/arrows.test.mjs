/* ═══ v2.3.7200: THE BOW NEEDS ARROWS (server/src/arrows.js; card ARW PR 1) ═══
 *
 * The owner, 2026-12-08: "Make it so bow now requires arrows. Each wood log
 * can be carved into 100 arrows (all 100 at once) ... Quest from mayor bro
 * awards 100 arrows now too".  The card's dodges, each a check here that a
 * tired change turns red:
 *   1. a carve: one log out, 100 arrows in, in ONE run of writes (a crash
 *      before that run loses both, never one);
 *   2. a carve of a key that is not a log (`arrows`, `fish_cod`,
 *      `__proto__`), or of a log not held: refused, nothing changed;
 *   3. a shot spends one; the 100th leaves 0; the 101st is dropped (its
 *      claim lands nothing) and says `arrows_out` ONCE; a claim whose relay
 *      never came takes an arrow, and none with an empty bag;
 *   4. a volley spends one an arrow, and its claims land only once paid;
 *   5. the welcome paid once and never twice (a rejoin, a second tab): the
 *      save migration `arrows-welcome` (schema 24) fills up to 100;
 *   6. firemaking asked to burn `arrows` refuses (the key is not a `wood_`);
 *   7. a shot sends no message and writes nothing by itself (cost-guard §26
 *      holds the minute);
 *   8. the flag off: free shots, carving refused.
 * And: the staff spends none; tut_1 pays 100; a player claim with no arrow
 * is dropped; a sparring clone needs none; Diego has no price for them.
 */
import { makeStorage, openRoom, fakeWs, join, settle } from './testroom.mjs';
import { ARROWS } from '../src/arrows.js';
import { QUEST_REWARDS } from '../src/data.js';
import { TRAPPING } from '../src/trapping.js';
import { BAG_ROADS } from '../src/bag.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import { RPG_SCHEMA_VERSION, runRpgMigrations } from '../src/migrations.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}
let T = 1_985_000_000_000;
const realNow = Date.now;
Date.now = () => T;

const BOW = { type: 'bow', tier: 'common', tierMult: 1, name: 'pine bow' };
async function setup(flags, opts = {}) {
  const storage = opts.storage || makeStorage();
  const room = await openRoom(storage, flags);
  const ws = fakeWs('a');
  const pid = opts.pid || 'bp_arw';
  await join(room, ws, pid, { loginTaken: true, data: { x: 0, y: 0, z: WHEEL_ZONE } });
  const ps = room.playerState[pid];
  ps.z = WHEEL_ZONE; ps.x = 0; ps.y = 0;
  ps.rangedWeapon = { ...BOW };
  room.monsters[WHEEL_ZONE] = [{ id: 'm_a', x: 200, y: 0, alive: true, hp: 50 }, { id: 'm_b', x: 220, y: 0, alive: true, hp: 50 }];
  const session = room.sessions.get(ws);
  const relay = (p = {}) => room._bowShotSeen(session, { x: ps.x, y: ps.y, ang: 0, isStaff: false, ...p }, T);
  const drop = (id) => room._bowShotDrop(ps, undefined, id, T);
  const msg = (m) => room.webSocketMessage(ws, JSON.stringify(m));
  const sent = (type) => ws.sent.filter((m) => m && m.type === type);
  return { storage, room, ws, ps, pid, session, relay, drop, msg, sent };
}
const arrowsOf = (ps) => (ps.inventory && Object.prototype.hasOwnProperty.call(ps.inventory, 'arrows') ? ps.inventory.arrows : 0);

/* ── 0. the table ── */
{
  const t = await setup();
  check('0. the key is `arrows`, never a log\'s (`wood_`)', ARROWS.KEY === 'arrows' && !ARROWS.KEY.startsWith('wood_'));
  check('0. one log makes 100, the welcome 100, the logs the Woodworker\'s five', ARROWS.PER_LOG === 100 && ARROWS.WELCOME === 100
    && Object.keys(ARROWS.LOGS).join() === Object.keys(TRAPPING.LOGS).join() && Object.keys(ARROWS.LOGS).length === 5);
  check('0. the four roads: a burn of the log, a mint of the arrows, a burn a shot, a mint of the welcome',
    BAG_ROADS.arrow_logs.class === 'burn' && BAG_ROADS.arrow_made.class === 'mint' && BAG_ROADS.bow_shot.class === 'burn' && BAG_ROADS.arrow_welcome.class === 'mint'
    && BAG_ROADS.bow_shot.dir === 'take' && BAG_ROADS.arrow_made.dir === 'give');
  check('0. Diego neither buys nor sells arrows (no family prices them: never more than the log they came from)', t.room._shopBaseValue('arrows') === null);
  check('0. the switch is on with no flag, and the cap says so', t.room._arrowsOn() === true && t.room._arrowsCap() === 1);
}

/* ── 1, 2. carving ── */
{
  const t = await setup();
  t.ps.inventory.wood_pine_log = 3;
  t.ps.inventory.arrows = 5;
  const b0 = t.storage.batches();
  await t.msg({ type: 'carve_arrows', payload: { log: 'wood_pine_log' } });
  await settle();
  const got = t.sent('arrows_carved');
  check('1. a carve: one log out, 100 arrows in', t.ps.inventory.wood_pine_log === 2 && t.ps.inventory.arrows === 105, t.ps.inventory);
  check('1. ...told `arrows_carved` with the log, the 100 and the new total', got.length === 1 && got[0].payload.log === 'wood_pine_log' && got[0].payload.n === 100 && got[0].payload.arrows === 105, got);
  const rec = t.storage._store.get('rpg:' + t.pid);
  check('1. ...saved: the stored bag holds both changes (saved before the reply goes)', rec && rec.inventory.wood_pine_log === 2 && rec.inventory.arrows === 105 && t.storage.batches() > b0, rec && rec.inventory);
  /* every tier of log */
  for (const log of Object.keys(TRAPPING.LOGS)) {
    t.ps.inventory[log] = 1;
    const a0 = t.ps.inventory.arrows;
    await t.msg({ type: 'carve_arrows', payload: { log } });
    check('1. ' + log + ' carves 100, the last one leaves no stack', t.ps.inventory.arrows === a0 + 100 && !Object.prototype.hasOwnProperty.call(t.ps.inventory, log), t.ps.inventory);
  }
}
{
  /* ONE run: the room dies before the carve's batch -- both changes are lost together */
  const storage = makeStorage();
  const t = await setup(undefined, { storage });
  t.ps.inventory.wood_softwood = 2;
  t.room._saveRpg(t.pid, t.ps);
  await settle();
  storage.crashAt(storage.batches());
  await t.msg({ type: 'carve_arrows', payload: { log: 'wood_softwood' } });
  await settle();
  const rec = storage._store.get('rpg:' + t.pid);
  check('1. the room dies before the carve\'s write: the stored bag has neither change (the log and its arrows are one run)',
    rec && rec.inventory.wood_softwood === 2 && !rec.inventory.arrows, rec && rec.inventory);
}
{
  const t = await setup();
  t.ps.inventory.wood_pine_log = 1; t.ps.inventory.fish_cod = 4; t.ps.inventory.arrows = 7;
  const before = JSON.stringify(t.ps.inventory);
  for (const log of ['arrows', 'fish_cod', '__proto__', 'constructor', 'wood_arrows', '']) {
    await t.room._handleCarveArrows(t.session, { log });
  }
  const why = t.sent('carve_refused').map((m) => m.payload.why);
  check('2. a carve of a key that is not one of the five logs is refused (`bad-log`), nothing changed', JSON.stringify(t.ps.inventory) === before && why.length === 6 && why.every((w) => w === 'bad-log'), { why, inv: t.ps.inventory });
  t.room._handleCarveArrows(t.session, { log: 'wood_hardwood' });
  check('2. ...and a log not in the bag (`no-log`), nothing changed', JSON.stringify(t.ps.inventory) === before && t.sent('carve_refused').slice(-1)[0].payload.why === 'no-log');
  const n0 = t.sent('carve_refused').length;
  await t.msg({ type: 'carve_arrows', payload: { log: '__proto__' } });
  await t.msg({ type: 'carve_arrows', payload: { log: 'fish_cod' } });
  check('2. ...the wire door refuses those first (the row\'s closed list): no answer, nothing changed', t.sent('carve_refused').length === n0 && JSON.stringify(t.ps.inventory) === before);
}

/* ── 3. a shot spends one; dry at 0 ── */
{
  const t = await setup();
  t.ps.inventory.arrows = 100;
  const w0 = t.ws.sent.length;
  let landed = 0;
  for (let i = 0; i < 100; i++) { T += 1000; t.relay(); if (!t.drop(i % 2 ? 'm_a' : 'm_b')) landed++; }
  check('3. a hundred shots spend a hundred: 0 left, the stack gone', !Object.prototype.hasOwnProperty.call(t.ps.inventory, 'arrows'), t.ps.inventory);
  check('3. ...and each lands its claim', landed === 100, landed);
  check('7. ...with no message sent a shot (the count rides the bag updates already sent)', t.ws.sent.length === w0, t.ws.sent.slice(w0).map((m) => m.type));
  check('7. ...and no write a shot: the record is marked for the regen drain (one put a REGEN_SAVE_MS at most)', t.ps._regenDirty === true);
  T += 1000;
  const r101 = t.relay();
  check('3. the 101st: refused at its relay (index.js relays nothing), no shot counted', r101 === false);
  check('3. ...its claim is dropped (bowshot\'s gate: no arrow seen, and none in the bag)', t.drop('m_a') === true);
  check('3. ...and `arrows_out` is said once', t.sent('arrows_out').length === 1 && t.sent('arrows_out')[0].payload.arrows === 0);
  for (let i = 0; i < 5; i++) { T += 1000; t.relay(); }
  check('3. ...never per attempt (five more dry relays: still once)', t.sent('arrows_out').length === 1);
  t.ps.inventory.arrows = 1;
  T += 1000; t.relay(); T += 1000; t.relay();
  check('3. a running-out after a paid arrow is said again (once)', t.sent('arrows_out').length === 2);
}
{
  /* a claim whose relay never came: an arrow from the bag */
  const t = await setup();
  t.ps.inventory.arrows = 2;
  T += 5000;
  const a = !t.drop('m_a');
  T += 1000;
  const b = !t.drop('m_b');
  T += 1000;
  const c = t.drop('m_a');
  check('3. claims with no relay seen take an arrow each from the bag, and with the bag empty are dropped', a && b && c && arrowsOf(t.ps) === 0, { a, b, c, inv: t.ps.inventory });
}
{
  /* the staff, the sword: nothing */
  const t = await setup();
  t.ps.inventory.arrows = 3;
  T += 1000;
  const r = t.relay({ isStaff: true });
  check('3. a staff\'s bolt spends no arrow', arrowsOf(t.ps) === 3 && r !== false);
  t.ps.inventory.arrows = 0; delete t.ps.inventory.arrows;
  T += 1000;
  check('3. ...and flies with none in the bag', t.relay({ isStaff: true }) !== false && t.sent('arrows_out').length === 0);
}
{
  /* a paid retreat's arrow costs one too */
  const t = await setup();
  t.ps.inventory.arrows = 2;
  t.ps._rollKind = 'retreat'; t.ps._rollUntil = T + 400;
  t.relay({ retreat: 1 });
  check('3. a paid retreat\'s arrow costs one', arrowsOf(t.ps) === 1);
}

/* ── 4. a volley: one an arrow ── */
{
  const t = await setup();
  t.ps.inventory.arrows = 10;
  T += 1000;
  t.room._pveSpecialPaid(t.ps, T);
  for (let i = 0; i < 3; i++) t.relay({ isSpecial: true, volley: 1, delayMs: i * 60 });
  check('4. a volley of three arrows spends three', arrowsOf(t.ps) === 7, t.ps.inventory);
  check('4. ...and its window\'s claims land (its arrows paid)', t.room._arrowsVolleyPaid(t.ps, T) === true && t.drop('m_a') === false);
}
{
  const t = await setup();
  T += 1000;
  t.room._pveSpecialPaid(t.ps, T);
  const r = [0, 1, 2].map(() => t.relay({ isSpecial: true, volley: 1 }));
  check('4. a volley with no arrows: its relays refused, its window lets no claim through', r.every((x) => x === false)
    && t.room._arrowsVolleyPaid(t.ps, T) === false && t.drop('m_a') === true, r);
}

/* ── a claim on a player ── */
{
  const t = await setup();
  T += 10000;
  check('3. a bow claim on a player with no arrow paid and none in the bag is dry', t.room._arrowsPvpDry(t.ps, false, T) === true);
  t.ps.inventory.arrows = 1;
  check('3. ...with one in the bag it lands, and takes it (its relay never came)', t.room._arrowsPvpDry(t.ps, false, T) === false && arrowsOf(t.ps) === 0);
  t.ps.inventory.arrows = 1;
  t.relay();
  T += 1000;
  check('3. ...an arrow paid at its relay lets its claims land, nothing more taken', t.room._arrowsPvpDry(t.ps, false, T) === false && t.room._arrowsPvpDry(t.ps, false, T) === false && arrowsOf(t.ps) === 0);
  T += 10000;
  const clone = { _spar: true, inventory: {} };
  check('3. a sparring clone never needs an arrow', t.room._arrowsPvpDry(clone, false, T) === false && t.room._arrowsPvpDry(clone, true, T) === false);
}

/* ── 5. Mayor Bro's quest and the welcome ── */
{
  const item = QUEST_REWARDS.tut_1.item;
  check('5. tut_1 pays 100 arrows beside the Pine Bow', Array.isArray(item) && item.some((i) => i.kind === 'inv' && i.key === 'arrows' && i.n === 100)
    && item.some((i) => i.kind === 'weapon' && i.weaponType === 'bow'));
  const t = await setup();
  const ok = t.room._grantQuestItem(t.ps, item.find((i) => i.key === 'arrows'), t.pid);
  check('5. ...granted through the quest\'s own road into the bag', ok === true && arrowsOf(t.ps) === 100);
}
{
  /* a character who handed tut_1 in before the arrows: the save migration */
  const storage = makeStorage();
  const pid = 'bp_arw_old';
  storage._store.set('rpg:' + pid, { coins: 50, inventory: { wood_pine_log: 1 }, level: 3, xp: 0, _quests: { tut_1: 'turnedIn' }, _v: 23 });
  const a = await setup(undefined, { storage, pid });
  await settle();
  check('5. a character who handed tut_1 in before: 100 arrows at the first join', arrowsOf(a.ps) === 100, a.ps.inventory);
  const rec = storage._store.get('rpg:' + pid);
  check('5. ...saved with its mark, the record\'s own shape number (no new rpg field, no row of its own)', rec && rec.inventory.arrows === 100 && rec._v === RPG_SCHEMA_VERSION && RPG_SCHEMA_VERSION >= 24
    && !('arrowsWelcome' in rec) && storage._store.get('aponce:' + pid) === undefined, rec && { inv: rec.inventory, v: rec._v });
  /* the same character again: a rejoin, then a second tab */
  a.ps.inventory.arrows = 40;
  a.room._saveRpg(pid, a.ps);
  await settle();
  const b = await setup(undefined, { storage, pid });
  await settle();
  const ws2 = fakeWs('tab2');
  await join(b.room, ws2, pid, { loginTaken: true, data: { x: 0, y: 0, z: WHEEL_ZONE } });
  await settle();
  check('5. the welcome is never paid twice (a rejoin, a second tab: 40 left stays 40)', arrowsOf(b.ps) === 40 && arrowsOf(b.room.playerState[pid]) === 40, b.room.playerState[pid].inventory);
  /* a character still to hand tut_1 in, and a new one */
  const notYet = { inventory: {}, _quests: { tut_1: 'active' }, _v: 23 };
  runRpgMigrations(notYet);
  const fresh = await setup(undefined, { pid: 'bp_arw_new' });
  await settle();
  const fr = fresh.storage._store.get('rpg:bp_arw_new');
  check('5. a character still to hand tut_1 in gets no welcome (its quest pays), and a new one is saved past it', !notYet.inventory.arrows && notYet._v === RPG_SCHEMA_VERSION
    && arrowsOf(fresh.ps) === 0 && (!fr || fr._v === RPG_SCHEMA_VERSION), { notYet, fr: fr && fr._v });
  /* idempotent: a re-run on a bag that holds 100 or more gives nothing, on one with fewer fills it up */
  const again = { inventory: { arrows: 130 }, _quests: { tut_1: 'turnedIn' }, _v: 23 };
  runRpgMigrations(again);
  const some = { inventory: { arrows: 30 }, _quests: { tut_1: 'turnedIn' }, _v: 23 };
  runRpgMigrations(some);
  const proto = { inventory: {}, _quests: JSON.parse('{"__proto__": {"tut_1": "turnedIn"}}'), _v: 23 };
  runRpgMigrations(proto);
  check('5. the migration fills UP TO 100 (a re-run gives nothing a bag holds), and reads only its own key', again.inventory.arrows === 130 && some.inventory.arrows === 100 && !proto.inventory.arrows, { again, some, proto: proto.inventory });
}

/* ── 6. firemaking reads `arrows` as no log ── */
{
  const t = await setup();
  t.ps.inventory.arrows = 50;
  await t.room._handleFiremakingRequest(t.session, { invKey: 'arrows' });
  check('6. firemaking asked to burn `arrows` refuses: the stack untouched', arrowsOf(t.ps) === 50);
}

/* ── 8. the flag off ── */
{
  const t = await setup({ arrows: false });
  check('8. `arrows: false`: off, and the cap gone', t.room._arrowsOn() === false && t.room._arrowsCap() === undefined);
  T += 1000;
  const r = t.relay();
  check('8. ...a shot with no arrows flies and lands, spending nothing', r !== false && t.drop('m_a') === false && arrowsOf(t.ps) === 0 && t.sent('arrows_out').length === 0);
  t.ps.inventory.arrows = 4;
  T += 1000; t.relay();
  check('8. ...and with arrows, spends none', arrowsOf(t.ps) === 4);
  t.ps.inventory.wood_pine_log = 1;
  await t.msg({ type: 'carve_arrows', payload: { log: 'wood_pine_log' } });
  check('8. ...carving is refused (`off`), nothing changed', t.sent('carve_refused').slice(-1)[0]?.payload.why === 'off' && t.ps.inventory.wood_pine_log === 1 && arrowsOf(t.ps) === 4);
  T += 5000;
  check('8. ...a volley\'s window and a player claim need no arrow', t.room._arrowsVolleyPaid(t.ps, T) === true && t.room._arrowsPvpDry(t.ps, false, T) === false && t.room._arrowsPvpDry(t.ps, true, T) === false);
}
{
  const t = await setup({ bowshot: false });
  check('8. `bowshot: false` turns arrows off too (it needs it: the "no arrow, no hit" is bowshot\'s gate)', t.room._arrowsOn() === false && t.room._arrowsCap() === undefined);
}

Date.now = realNow;
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);

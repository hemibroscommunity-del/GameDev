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
/* v2.3.7200 (card ARW part 3, sitting 87's mend 1): THE GUARD the case above
   could not be -- an `await` between the log's take and the arrows' give, a
   save between them, or a refusal after the take (a stack "full") all left
   it green.  Each is planted and goes red here. */
{
  /* the running room: the moment the handler returns (never awaited), both
     changes are in the bag; and they reach storage in exactly ONE batch,
     so a restart after the carve's first batch never finds one without the
     other (crashAt(b0 + 1)) */
  const storage = makeStorage();
  const t = await setup(undefined, { storage });
  t.ps.inventory.wood_maple_wood = 1;
  t.ps.inventory.arrows = 3;
  t.room._saveRpg(t.pid, t.ps);
  await settle();
  T += 120_000;   /* the player's save pace full: the carve saves at once */
  const b0 = storage.batches();
  storage.crashAt(b0 + 1);
  const r = t.room._handleCarveArrows(t.session, { log: 'wood_maple_wood' });
  const midLog = Object.prototype.hasOwnProperty.call(t.ps.inventory, 'wood_maple_wood');
  const midArrows = arrowsOf(t.ps);
  check('1. the carve is ONE synchronous run: the moment its handler returns (no await), the log is gone AND the 100 are in',
    !(r && typeof r.then === 'function') && !midLog && midArrows === 103, { async: !!(r && typeof r.then === 'function'), midLog, midArrows });
  await settle();
  const rec = storage._store.get('rpg:' + t.pid);
  check('1. ...written in exactly ONE batch: a restart after it finds the log gone and the 100 in, never one without the other',
    storage.batches() - b0 === 1 && rec && !Object.prototype.hasOwnProperty.call(rec.inventory, 'wood_maple_wood') && rec.inventory.arrows === 103,
    { batches: storage.batches() - b0, inv: rec && rec.inventory });
}
{
  /* the give is never refused once the log is taken: no stack is "full"
     (the owner: no play caps), whatever the bag holds */
  const t = await setup();
  for (const [held, keys] of [[9_999, 0], [99_999, 0], [1_000_000_000, 0], [0, 400]]) {
    for (const k of Object.keys(t.ps.inventory)) delete t.ps.inventory[k];
    for (let i = 0; i < keys; i++) t.ps.inventory['fish_k' + i] = 1;
    if (held) t.ps.inventory.arrows = held;
    t.ps.inventory.wood_cedar_wood = 1;
    const n0 = t.sent('carve_refused').length;
    t.room._handleCarveArrows(t.session, { log: 'wood_cedar_wood' });
    const refused = t.sent('carve_refused').length > n0;
    const logGone = !Object.prototype.hasOwnProperty.call(t.ps.inventory, 'wood_cedar_wood');
    check('1. a carve with ' + held + ' arrows and ' + keys + ' other stacks: the log taken and the 100 given, no refusal after the take',
      !refused && logGone && arrowsOf(t.ps) === held + 100, { refused, logGone, arrows: arrowsOf(t.ps) });
  }
}
{
  /* the syntax tree: in _handleCarveArrows nothing is awaited, and after the
     log's bagTake no statement returns, throws or refuses -- every refusal
     comes before anything is taken (a planted `if (...) return
     refuse('full')` after the take turns this red whatever the bag holds) */
  const { readFileSync } = await import('node:fs');
  const { createRequire } = await import('node:module');
  let B = null;
  for (const pkg of ['server/package.json', 'package.json']) {
    try { const req = createRequire(new URL('../../' + pkg, import.meta.url)); const tr = req('@babel/traverse'); B = { parse: req('@babel/parser').parse, traverse: tr.default || tr }; break; } catch (e) { /* the next */ }
  }
  check('1. @babel/parser and @babel/traverse load (npm install in the root or server/)', !!B);
  if (B) {
    const src = readFileSync(new URL('../src/arrows.js', import.meta.url), 'utf8');
    const ast = B.parse(src, { sourceType: 'module' });
    let fn = null;
    B.traverse(ast, { ObjectMethod(p) { if (p.node.key && p.node.key.name === '_handleCarveArrows') { fn = p; p.stop(); } } });
    const found = { fn: !!fn, async: !!(fn && (fn.node.async || fn.node.generator)), awaits: 0, after: [] };
    if (fn) {
      fn.traverse({ AwaitExpression() { found.awaits++; }, YieldExpression() { found.awaits++; } });
      const body = fn.node.body.body;
      const isTake = (st) => { let hit = false; B.traverse(st, { CallExpression(q) { if (q.node.callee.name === 'bagTake') hit = true; } }, fn.scope, null, fn); return hit; };
      const at = body.findIndex(isTake);
      found.take = at;
      for (const st of at < 0 ? [] : body.slice(at + 1)) {
        if (st.type === 'ReturnStatement' || st.type === 'ThrowStatement') found.after.push(st.type + '@' + st.loc.start.line);
        B.traverse(st, {
          Function(q) { q.skip(); },
          ReturnStatement(q) { found.after.push('return@' + q.node.loc.start.line); },
          ThrowStatement(q) { found.after.push('throw@' + q.node.loc.start.line); },
          CallExpression(q) { if (q.node.callee.name === 'refuse') found.after.push('refuse@' + q.node.loc.start.line); },
        }, fn.scope, null, fn);
      }
      const give = body.findIndex((st, i) => i > at && /bagGive\(/.test(src.slice(st.start, st.end)));
      found.give = give;
    }
    check('1. the syntax tree: _handleCarveArrows awaits nothing, and nothing after the log\'s take returns, throws or refuses; the give is the next statement',
      found.fn && !found.async && found.awaits === 0 && found.take >= 0 && found.after.length === 0 && found.give === found.take + 1, found);
  }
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

/* v2.3.7200 (card ARW part 3, sitting 87's mend 2): a volley loosed with 1 or
   2 arrows lands 1 or 2 claims, never 3 for 1 -- through the real claim
   (combat.js _handleMonsterDamage), one claim an arrow paid */
{
  const t = await setup();
  /* a monster built the room's way (a zone's table: the Wheel's own come
     from its bake), then set in the archer's Wheel 300 px east */
  const zc = t.room._getZoneConfig('meadow');
  const spawn = (zc && zc.spawns && zc.spawns[0]) || { arch: 'fodder' };
  const mk = (id) => {
    const m = t.room._makeZoneMonster('meadow', zc, spawn, id, t.ps.x + 300, t.ps.y, 3);
    m.x = t.ps.x + 300; m.y = t.ps.y;
    m.hp = m.maxHp = 1e7; m.alive = true; m.atkCd = T + 1e9;
    t.room.monsters[WHEEL_ZONE].push(m);
    return m;
  };
  const claim = (m) => { const hp0 = m.hp; delete t.ps._monHitCad; t.room._handleMonsterDamage(t.session, { monsterId: m.id, zone: WHEEL_ZONE, slot: 'ranged', special: true, part: 3 }); return hp0 - m.hp; };
  const volley = (held) => {
    T += 10_000; t.ps._pveSpec = undefined; t.ps.mana = t.ps.maxMana = 1000;
    if (held) t.ps.inventory.arrows = held; else delete t.ps.inventory.arrows;
    const m = mk('arw_v' + held);
    t.room._pveSpecialPaid(t.ps, T);
    const relays = [0, 1, 2].map((i) => t.relay({ isSpecial: true, volley: 1, delayMs: i * 60 }));
    const got = [];
    for (let i = 0; i < 3; i++) { T += 200; got.push(claim(m)); }
    return { relays, landed: got.filter((d) => d > 0).length, left: arrowsOf(t.ps) };
  };
  const three = volley(10), two = volley(2), one = volley(1), none = volley(0);
  check('4. a volley with 10 in the bag: three relays paid, three claims land (7 left)', three.landed === 3 && three.left === 7, three);
  check('4. ...with 2: two relays paid, the third refused, and TWO claims land, never three', two.relays.filter((r) => r !== false).length === 2 && two.landed === 2 && two.left === 0, two);
  check('4. ...with 1: one paid, ONE claim lands (sitting 87: three landed for one arrow)', one.relays.filter((r) => r !== false).length === 1 && one.landed === 1 && one.left === 0, one);
  check('4. ...with none: nothing paid, nothing lands', none.relays.every((r) => r === false) && none.landed === 0, none);
}

/* v2.3.7200 (card ARW part 4, sitting 88's hold 1): a volley's arrows
   pierce with no limit (src/game/playerActions.js), so an honest volley
   through monsters in a line claims each monster once an arrow.  Counted per
   claim, 3 arrows through 2 monsters landed 3 of 6 (and 3 of 9 through
   three); counted per TARGET, each paid arrow hits each monster once, through
   the real claim (combat.js _handleMonsterDamage) */
{
  const t = await setup();
  const zc = t.room._getZoneConfig('meadow');
  const spawn = (zc && zc.spawns && zc.spawns[0]) || { arch: 'fodder' };
  let made = 0;
  const mk = (dx) => {
    const m = t.room._makeZoneMonster('meadow', zc, spawn, 'arw_line' + (made++), t.ps.x + dx, t.ps.y, 3);
    m.x = t.ps.x + dx; m.y = t.ps.y;
    m.hp = m.maxHp = 1e7; m.alive = true; m.atkCd = T + 1e9;
    t.room.monsters[WHEEL_ZONE].push(m);
    return m;
  };
  const claim = (m) => { const hp0 = m.hp; delete t.ps._monHitCad; t.room._handleMonsterDamage(t.session, { monsterId: m.id, zone: WHEEL_ZONE, slot: 'ranged', special: true, part: 3 }); return hp0 - m.hp > 0; };
  /* `held` in the bag, three relays, then each arrow's claims on every
     monster of `line` (`times` claims an arrow on each: 1 the page's own) */
  const volley = (held, line, times = 1) => {
    T += 10_000; t.ps._pveSpec = undefined; t.ps.mana = t.ps.maxMana = 1000;
    t.ps._hitBucket = undefined;
    if (held) t.ps.inventory.arrows = held; else delete t.ps.inventory.arrows;
    const ms = line.map((dx) => mk(dx));
    t.room._pveSpecialPaid(t.ps, T);
    const relays = [0, 1, 2].map((i) => t.relay({ isSpecial: true, volley: 1, delayMs: i * 60 }));
    const each = ms.map(() => 0);
    for (let i = 0; i < 3 * times; i++) { T += 120; ms.forEach((m, k) => { if (claim(m)) each[k]++; }); }
    return { paid: relays.filter((r) => r !== false).length, landed: each.reduce((a, b) => a + b, 0), each };
  };
  const two = volley(10, [300, 340]);
  check('4. a volley of three through TWO monsters in a line lands 6, three on each (sitting 88: 3 of 6)', two.paid === 3 && two.landed === 6 && two.each.every((n) => n === 3), two);
  const three = volley(10, [300, 340, 380]);
  check('4. ...through THREE lands 9 (sitting 88: 3 of 9)', three.paid === 3 && three.landed === 9, three);
  const oneTwo = volley(1, [300, 340]);
  check('4. ...with ONE arrow paid, through two monsters: 2 land, one on each, never 3 or more', oneTwo.paid === 1 && oneTwo.landed === 2 && oneTwo.each.every((n) => n === 1), oneTwo);
  const twoThree = volley(2, [300, 340, 380]);
  check('4. ...with TWO paid through three: 6 land, two on each', twoThree.paid === 2 && twoThree.landed === 6 && twoThree.each.every((n) => n === 2), twoThree);
  const script = volley(1, [300, 340], 3);
  check('4. a script claiming each monster three times on ONE arrow paid lands one on each (2), never 3 for 1 again', script.paid === 1 && script.landed === 2, script);
}

/* ...and the same on players (combat.js _resolvePvPAttack, the per-player
   take in its loop): a consented pair, two targets in a line, the target
   named on each claim as the page names it */
{
  const t = await setup();
  const others = ['bp_arw_p1', 'bp_arw_p2'];
  for (const id of others) await join(t.room, fakeWs(id), id, { loginTaken: true, data: { x: 0, y: 0, z: WHEEL_ZONE } });
  const B = others.map((id) => t.room.playerState[id]);
  if (!t.room._pvpConsent) t.room._pvpConsent = new Map();
  t.room._saveRpg = () => {}; t.room._saveRpgVitals = () => {}; t.room._queuePlayerStateFlush = () => {};
  t.room.stateHistory = {};
  let landed = Object.create(null);
  const origApply = t.room._applyDamage.bind(t.room);
  t.room._applyDamage = function (ps, raw, blk, opts) { if (ps && ps.id !== undefined) landed[ps.id] = (landed[ps.id] || 0) + 1; else { for (const id of others) if (t.room.playerState[id] === ps) landed[id] = (landed[id] || 0) + 1; } return origApply(ps, raw, blk, opts); };
  const pvpVolley = (held, times = 1) => {
    T += 10_000;
    t.room._pvpHitLanes = new Map();
    landed = Object.create(null);
    if (held) t.ps.inventory.arrows = held; else delete t.ps.inventory.arrows;
    t.ps.z = WHEEL_ZONE; t.ps.x = 0; t.ps.y = 0; t.ps.dead = t.ps.dying = false;
    B.forEach((b, k) => {
      Object.assign(b, { z: WHEEL_ZONE, x: 40 + 40 * k, y: 0, dead: false, dying: false, disconnected: false, blocking: false, dodging: false, _zoneEntryGraceUntil: 0 });
      b.maxHp = 1e6; b.hp = 1e6;
      t.room._pvpConsent.set(t.room._pvpPairKey(t.pid, others[k]), T + 3_600_000);
    });
    /* a paid PvP special window wide enough for every claim: what this asks
       is the ARROWS' count, not pvpbalance's three a window */
    t.room._pvpSpecialPaid(t.ps, T); t.ps._pvpSpecLeft = 99;
    const relays = [0, 1, 2].map((i) => t.relay({ isSpecial: true, volley: 1, delayMs: i * 60 }));
    for (let i = 0; i < 3 * times; i++) {
      T += 60;
      for (const id of others) { t.room._pvpHitLanes = new Map(); t.room._resolvePvPAttack(t.session, { kind: 'ranged', special: true, part: 3, range: 900, arc: 3, angle: 0, target: id }); }
    }
    const each = others.map((id) => landed[id] || 0);
    return { paid: relays.filter((r) => r !== false).length, landed: each[0] + each[1], each };
  };
  const full = pvpVolley(10);
  check('4. a volley of three through TWO players in a line lands 6, three on each', full.paid === 3 && full.landed === 6 && full.each.every((n) => n === 3), full);
  const one = pvpVolley(1);
  check('4. ...with ONE arrow paid: 2 land, one on each player, never 3 or more', one.paid === 1 && one.landed === 2 && one.each.every((n) => n === 1), one);
  const script = pvpVolley(1, 3);
  check('4. ...and a script claiming each player three times on one arrow still lands 2', script.paid === 1 && script.landed === 2, script);
  const none = pvpVolley(0);
  check('4. ...with none paid, nothing lands on a player', none.paid === 0 && none.landed === 0, none);
}

/* v2.3.7200 (card ARW part 3, sitting 87's mend 3): one honest shot pays ONE
   arrow -- its relay paid it, and a claim of it that misses the shot's
   reach or path falls to the lost path, which must not pay again */
{
  const t = await setup();
  t.ps.inventory.arrows = 10;
  T += 5000;
  /* the relay: an arrow shot due west (ang = PI), paid at the relay */
  t.relay({ ang: Math.PI });
  const afterRelay = arrowsOf(t.ps);
  /* its claim names m_a, due EAST: off the shot's path, so the lost path */
  T += 300;
  const landed = !t.drop('m_a');
  check('3. one honest shot whose claim misses its path: the relay paid one (10 -> 9), the lost path pays none (never 9 -> 8)',
    afterRelay === 9 && arrowsOf(t.ps) === 9, { afterRelay, now: arrowsOf(t.ps), landed });
  /* that paid arrow covers ONE lost claim: a second pays from the bag */
  T += 300;
  const second = !t.drop('m_b');
  check('3. ...and its arrow covers one lost claim only: a second claim with no relay pays its own (9 -> 8)', !second || arrowsOf(t.ps) === 8, { second, now: arrowsOf(t.ps) });
  /* an old paid arrow (past ARROWS.PAID_MS) covers nothing: asked of the
     credit itself, so the answer is the same whatever `bowpath` and
     `bowreach` say about the claim (switches-thrown) */
  T += 10_000;
  t.relay({ ang: Math.PI });
  const q = t.room._bowShotState(t.ps).q;
  const fresh = t.room._arrowsRelayCredit(t.ps, q, T);
  T += ARROWS.PAID_MS + 1000;
  const stale = t.room._arrowsRelayCredit(t.ps, q, T);
  check('3. ...a paid arrow older than ARROWS.PAID_MS covers no lost claim (a fresh one does)', !!(fresh && fresh.paid) && stale === null, { fresh: !!fresh, stale: !!stale });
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

/* v2.3.7200 (card ARW part 3, sitting 87's sixth): with `arrows: false` the
   welcome WAITS, as the switch row says -- no arrows and no stamp, so the
   record keeps 23 and is paid at the first load after the switch is back on */
{
  const storage = makeStorage();
  const pid = 'bp_arw_wait';
  storage._store.set('rpg:' + pid, { coins: 50, inventory: { wood_pine_log: 1 }, level: 3, xp: 0, _quests: { tut_1: 'turnedIn' }, _v: 23 });
  const off = await setup({ arrows: false }, { storage, pid });
  await settle();
  off.room._saveRpg(pid, off.ps);
  await settle();
  const recOff = storage._store.get('rpg:' + pid);
  check('5. `arrows: false`: a character who handed tut_1 in before gets no welcome at the join, and its saves keep schema 23 (the welcome waits)',
    arrowsOf(off.ps) === 0 && recOff && !recOff.inventory.arrows && recOff._v === 23, recOff && { inv: recOff.inventory, v: recOff._v });
  const on = await setup(undefined, { storage, pid });
  await settle();
  const recOn = storage._store.get('rpg:' + pid);
  check('5. ...the switch back on: the next join pays the 100 and stamps 24, once', arrowsOf(on.ps) === 100 && recOn && recOn.inventory.arrows === 100 && recOn._v === RPG_SCHEMA_VERSION,
    recOn && { inv: recOn.inventory, v: recOn._v });
  const pure = { inventory: {}, _quests: { tut_1: 'turnedIn' }, _v: 23 };
  const r = runRpgMigrations(pure, { arrows: false });
  check('5. ...the migration itself: told the switch is off it waits (no arrows, no stamp, nothing failed)', r.waited === 'arrows-welcome' && !r.failed && pure._v === 23 && !pure.inventory.arrows, { r, pure });
}

/* v2.3.7200 (card ARW part 4, sitting 88's advice b): the switch turned back
   on MID-SESSION pays a player online the welcome they waited for at their
   join (a kept-body takeover never loads the record again): the arrows, the
   stamp 24 and the put in one run, then their state; never twice */
{
  const storage = makeStorage();
  const pid = 'bp_arw_live';
  storage._store.set('rpg:' + pid, { coins: 50, inventory: { wood_pine_log: 1 }, level: 3, xp: 0, _quests: { tut_1: 'turnedIn' }, _v: 23 });
  const t = await setup({ arrows: false }, { storage, pid });
  await settle();
  const before = arrowsOf(t.ps);
  const states0 = t.sent('player_state').length + t.sent('state_sync').length;
  delete t.room._liveFlags.arrows;
  const b0 = storage.batches();
  t.room._arrowsFlagChanged();
  /* the moment it returns: the arrows in, the put issued (nothing awaited) */
  const inRun = arrowsOf(t.ps) === 100 && (await t.room.state.storage.get('rpg:' + pid) || {})._v === RPG_SCHEMA_VERSION;
  await settle();
  const oneBatch = storage.batches() - b0;
  const rec = storage._store.get('rpg:' + pid);
  check('5. `arrows` turned back on mid-session: the player who waited gets the 100 at once, saved with its stamp 24 before their state is sent',
    before === 0 && inRun && oneBatch === 1 && arrowsOf(t.ps) === 100 && rec && rec.inventory.arrows === 100 && rec._v === RPG_SCHEMA_VERSION
    && t.sent('player_state').length + t.sent('state_sync').length > states0, { before, inRun, oneBatch, rec: rec && { inv: rec.inventory, v: rec._v } });
  t.ps.inventory.arrows = 40;
  t.room._liveFlags.arrows = false; t.room._arrowsFlagChanged();
  delete t.room._liveFlags.arrows; t.room._arrowsFlagChanged();
  t.room._saveRpg(pid, t.ps);
  await settle();
  check('5. ...and never twice: off and on again, 40 left stays 40, the record at 24', arrowsOf(t.ps) === 40 && storage._store.get('rpg:' + pid)._v === RPG_SCHEMA_VERSION && storage._store.get('rpg:' + pid).inventory.arrows === 40);
}

/* v2.3.7200 (card ARW part 4, sitting 88's advice a): the welcome waits ONLY
   for a record owed it.  Waiting first held every record at 23: one still to
   hand tut_1 in got the quest's 100 meanwhile and, once the switch was back
   on, this top-up again (shot down to 20, it came back to 100) */
{
  const notOwed = { inventory: {}, _quests: { tut_1: 'active' }, _v: 23 };
  const r1 = runRpgMigrations(notOwed, { arrows: false });
  const full = { inventory: { arrows: 100 }, _quests: { tut_1: 'turnedIn' }, _v: 23 };
  const r2 = runRpgMigrations(full, { arrows: false });
  check('5. `arrows: false`: a record owed no welcome (tut_1 not handed in; or 100 held) never waits: stamped 24 at once',
    !r1.waited && notOwed._v === RPG_SCHEMA_VERSION && !r2.waited && full._v === RPG_SCHEMA_VERSION && full.inventory.arrows === 100, { r1, notOwed, r2, full });
  /* ...so it hands tut_1 in (the quest's 100), shoots 80, and the switch
     comes back on: no second 100 */
  notOwed._quests.tut_1 = 'turnedIn';
  notOwed.inventory.arrows = 20;
  const r3 = runRpgMigrations(notOwed);
  check('5. ...and that record, handing tut_1 in while the switch was off and shooting down to 20, gets no top-up when it is back on',
    notOwed.inventory.arrows === 20 && !r3.changed, { r3, inv: notOwed.inventory });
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
/* v2.3.7200 (card ARW part 4, sitting 88's hold 2): the LOST path with the
   flag off -- a claim whose relay never came (bowshot.js _bowShotTake's
   `drawn` branch) spends no bag arrow.  _arrowLostPay's own `_arrowsOn()`
   is the only thing between that claim and a bag arrow: deleted, the
   cases above stayed green */
{
  const t = await setup({ arrows: false });
  t.ps.inventory.arrows = 7;
  T += 5000;
  const landed = t.drop('m_a') === false;
  T += 400;
  const second = t.drop('m_b') === false;
  check('8. `arrows: false`: a claim with no relay (the lost path) lands and leaves the bag\'s arrows untouched (7)', landed && arrowsOf(t.ps) === 7, { landed, second, arrows: arrowsOf(t.ps) });
  check('8. ...and asked directly, the lost path pays nothing', t.room._arrowLostPay(t.ps, T) === true && arrowsOf(t.ps) === 7);
}
{
  const t = await setup({ bowshot: false });
  check('8. `bowshot: false` turns arrows off too (it needs it: the "no arrow, no hit" is bowshot\'s gate)', t.room._arrowsOn() === false && t.room._arrowsCap() === undefined);
}

Date.now = realNow;
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);

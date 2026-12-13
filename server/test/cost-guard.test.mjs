/* ═══ v2.3.3270: THE COST GUARD -- what play writes to storage stays what it is ═══
 *
 * The owner: "Build my game so that it's the most cost effective that it can
 * be without losing quality."  On Cloudflare's paid plan every storage put or
 * delete is a row written ($1.00 a million past 50 million a month), and at
 * 20,000 monthly players that is the biggest line of the bill
 * (docs/specs/cost-diet.md).  Measured (tools/qa/load/cost-audit.mjs), the
 * room already writes the least it can without a player ever seeing a reward
 * roll back (ARCHITECTURE-HANDOFF rule 10): nothing while you stand or walk,
 * one row a kill or a harvest, your health at most every REGEN_SAVE_MS.  This
 * suite holds those lines, so a feature that saves on a timer, on a move or
 * twice an event fails here instead of on the bill.  It has happened: the
 * regen tick once saved every 670 ms (5,455 rows a player-hour, v2.3.1619).
 *
 *   1. standing still in BroTown writes nothing of yours (and the idle
 *      logout's close a row or two);
 *   2. walking BroTown for 3 minutes writes nothing of yours;
 *   3. regenerating writes your record at most once a REGEN_SAVE_MS;
 *   4. a monster's hits (out of the near-death band) the same;
 *   5. a kill writes your record once, and the codex at most once a SAVE_MS;
 *   6. gathering: the bot statistics at most once a PUT_MIN_MS (5 minutes
 *      since v2.3.3270, was 30 s), your record at most once a harvest;
 *   7. a new character's join and arrival in the Wheel, and a returning
 *      one's, in a handful of rows;
 *   8. the room's own writes with one player in it for 10 minutes.
 *   9. v2.3.3293 (the architecture review): a tap a script can send as fast
 *      as it likes writes a bounded number of rows -- a shield on and off
 *      200 times in 2 s, a weapon in and out of a trade window 100 times
 *      (they wrote 200 and ~250);
 *  22. v2.3.5194: a request's id writes no row while `reqstamp` is off (a
 *      market order's rides its own row); on, ONE stamp row a request with
 *      no record of its own (reqonce.js).
 *  10. v2.3.3513: a gem set into a weapon writes the record once, and a
 *      refused ask writes nothing (weapongem.js);
 *  11. v2.3.3981: one ore a bar -- smelting or hardening all writes the
 *      record once, and an ask with nothing to pay writes nothing;
 *  12. v2.3.4036: fishing writes the fish log (the catches to weigh) at most
 *      once a SAVE_MS, and tapping Inspect writes no more rows than the fish
 *      caught (fishlog.js) -- a refused one writes nothing; v2.3.6958: a fish
 *      weighed at its catch writes the log only on a personal best (and the
 *      board only when it places), and Inspect on it writes nothing;
 *  13. v2.3.4384: a death outside town writes its pile's row once (one more
 *      row a death, the owner's "save it"), and the pile's end -- taken or
 *      run out -- deletes it once (deathpile.js);
 *  14. v2.3.4401: a refused quest tap (now answered) writes nothing;
 *  15. v2.3.5080: the day's book (daybook.js) writes nothing while nothing is
 *      added, and at most one row a DAYBOOK.PACE_MS (5 minutes) while its
 *      parts are added to on every tick -- 13 in an hour at most;
 *  15d. v2.3.5287: the storage's size (daybook.js storeSizeRide, card R PR
 *      8) rides the book's own puts: an hour of adds writes the book no more
 *      often with the size read than without, and reads it once;
 *  15e. v2.3.5193: the send door's counts (send.js, card K PR 8) ride the
 *      book's own puts: a room that only sends writes no book row, and an
 *      hour of sends and adds writes the book no more often than 15b;
 *  16. v2.3.5092: the transfer ledger (xfer.js) writes ONE row a settlement
 *      between two players (the trade window: five trades, five rows; and
 *      its delete 90 days on, XFER.KEEP_DAYS), none a kill (a purse taken in
 *      No man's land by its killer) and none an empty window;
 *  17. v2.3.5089: an arena match's settlement (gladiator.js), its plan on,
 *      writes the old order's puts and ONE more, its plan (and deletes it
 *      once paid: two rows a match): 6 puts in a 1 v 1; off (the default
 *      until the owner's yes, v2.3.5095) the old order's 5;
 *  18. v2.3.5285 (card R PR 6): a player's daily copy (admin.js
 *      _rpgSnapshotMaybe): `fullsnap` off (`false`; ON by default since v2.3.6000), the rows read and
 *      written as before; on, TWO keys more read (the vault, the pets), no
 *      row more written, the copy's bytes grown by theirs;
 *  19. v2.3.5285: a restart (`character_reset`): `resetbook` off (`false`;
 *      ON by default since v2.3.6000), the rows as before; on, ONE row more written (`econ_gone`)
 *      and one key more read (the vault's delete moves into the character's
 *      run: not a row more);
 *  20. v2.3.5290 (card R PR 11): a wagered duel's pot: `xferescrow` off
 *      (`false`; ON by default since v2.3.6000), the rows as before and no `xfer:` row; on, ONE row
 *      more (its `xfer:` row; its delete 90 days on: two over its life);
 *  21. v2.3.5292 (card R PR 13): a match's sponsorship stakes settled (2
 *      backing the winner, 3 the loser): `xferescrow` off (`false`; ON by default since v2.3.6000),
 *      the rows as before and no `xfer:` row; on, ONE row more a LOSING
 *      stake (3), none for a winning one;
 *  23. v2.3.5293 (card R PR 17): an Auction House buy-now and a market
 *      cross: `xferescrow` off (`false`; ON by default since v2.3.6000), the rows as before and no
 *      `xfer:` row; on, ONE row more a sale;
 *  24. v2.3.5810 (card RV PR 10, the owner's "Yes to all"): a daily spin
 *      payout writes ONE row more with `paidmark` on (the default), the
 *      daily record in the credit's own run; the login spin's none;
 *  25. v2.3.7002 (card FRM PR 2): the town's plots (farmspots.js): a dig, a
 *      water or a fill writes ONE row (its sector); a plant, a feed or a
 *      harvest TWO (its sector and `rpg:`); a look none, and a room's first
 *      look reads sixteen keys once;
 * A line here may move when a feature really needs the rows: say so in the
 * PR, in plain words, as the memory budget asks (CLAUDE.md).
 */
import { GameRoom } from '../src/index.js';
import { BOTFP } from '../src/botfp.js';
import { CODEX } from '../src/codex.js';
import { WHEEL_SPAWNS } from '../src/wheelspawns.js';
import { PACE } from '../src/flood.js';
import { shieldSig } from '../src/shieldwear.js';
import { DAYBOOK, bookAdd } from '../src/daybook.js';
import { XFER } from '../src/xfer.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}

let NOW = 1_760_000_000_000;
Date.now = () => NOW;
/* the room's dice, the same every run */
{
  let a = 12345;
  Math.random = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
}

/* storage that keeps a copy of what is put, as a Durable Object's does, and
   counts every row written by its key */
function countingState() {
  const m = new Map();
  const writes = [];
  const clone = (v) => (v === undefined ? undefined : structuredClone(v));
  const note = (k) => writes.push(String(k));
  return {
    writes, store: m,
    storage: {
      async get(k) {
        if (Array.isArray(k)) { const r = new Map(); for (const x of k) if (m.has(x)) r.set(x, clone(m.get(x))); return r; }
        return clone(m.get(k));
      },
      async put(k, v) {
        if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) { note(kk); m.set(kk, clone(vv)); } return; }
        note(k); m.set(k, clone(v));
      },
      async delete(k) {
        if (Array.isArray(k)) { for (const x of k) { note(x); m.delete(x); } return k.length; }
        note(k); return m.delete(k);
      },
      async list(opts) {
        const r = new Map(); const p = (opts && opts.prefix) || '';
        for (const [k, v] of m) if (k.startsWith(p)) r.set(k, clone(v));
        return r;
      },
    },
    getWebSockets: () => [], acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => new Response('{}') }) } };
function fakeWs() { return { sent: 0, send() { this.sent++; }, close() {} }; }
function baseSession() { return { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now(), moveSig: '' }; }

async function makeRoom() {
  const state = countingState();
  const room = new GameRoom(state, mockEnv);
  let tickFn = null;
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = (fn, ms) => { if (ms === room.TICK_RATE && !tickFn) { tickFn = fn; return 1; } return realSetInterval(fn, ms); };
  room.startTickLoop();
  globalThis.setInterval = realSetInterval;
  room._liveFlags = {};
  return { room, tickFn, state };
}
const ARRIVAL = { x: 21504, y: 21792 };
const mv = (x, y, vx = 0, vy = 0, z = 'wheel') => ({ type: 'move', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, d: 'down', f: 'south',
  eqc: 'none', eql: 'none', eqs: 'none', ex: null, z, vx: Math.round(vx), vy: Math.round(vy), dodging: false, blocking: false, ba: null, dead: false });
async function join(room, id, phrase) {
  const ws = fakeWs();
  room.sessions.set(ws, baseSession());
  /* v2.3.5610: `phrase`: a join with a key (a real phone's); without one, a guest's (guestlazy.js) */
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, ...(phrase ? { phrase } : {}), protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
  await room.webSocketMessage(ws, JSON.stringify(mv(ARRIVAL.x, ARRIVAL.y)));   /* down the stairs, into the Wheel */
  return { ws, id };
}
const send = (room, p, m) => room.webSocketMessage(p.ws, JSON.stringify(m));
/* rows written under keys that carry this player's id */
const mine = (state, id, from = 0) => state.writes.slice(from).filter((k) => k.indexOf(id) >= 0);
const byPrefix = (keys) => keys.reduce((o, k) => { const p = k.split(':')[0]; o[p] = (o[p] || 0) + 1; return o; }, {});
/* `step`: the clock's stride.  The room's tick reads the clock, so a longer
   stride runs the same minutes in fewer ticks -- for what does not count ticks
   (a walk, a harvest, the idle logout); the regen tick does, so 3 and 4 keep
   the room's own TICK_RATE */
async function run(room, tickFn, ms, each, step) {
  const end = NOW + ms;
  const dt = step || room.TICK_RATE;
  while (NOW < end) { NOW += dt; if (each) await each(dt); tickFn(); }
}
const FAST = 110;

/* ── 1. standing still ─────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  const p = await join(room, 'cg_stand');
  const w0 = state.writes.length;
  /* the quiet phone standing: a copy of its move every 10 s (quietPhone.js) */
  let since = 0;
  const stand = (ms) => run(room, tickFn, ms, async (dt) => { since += dt; if (since >= 10000) { since = 0; await send(room, p, mv(ARRIVAL.x, ARRIVAL.y)); } }, FAST);
  await stand(100000);
  const w = mine(state, 'cg_stand', w0);
  check('1. standing still in BroTown writes nothing of yours', w.length === 0, byPrefix(w));
  /* with no thumb on anything for 2 minutes the room logs you out
     (IDLE_TIMEOUT_MS), and the close writes what it keeps for you once */
  await stand(3 * 60000);
  const w2 = mine(state, 'cg_stand', w0);
  check(`1b. ...and three minutes more, the idle logout included, writes ${w2.length} (${Object.entries(byPrefix(w2)).map((e) => e.join(' ')).join(', ') || 'none'}), at most 2`,
    w2.length <= 2, byPrefix(w2));
}

/* ── 2. walking ────────────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  const p = await join(room, 'cg_walk');
  const w0 = state.writes.length;
  let x = ARRIVAL.x, y = ARRIVAL.y, ang = 0, acc = 0;
  const SP = 0.165;   /* px a ms */
  await run(room, tickFn, 3 * 60000, async (stride) => {
    acc += stride;
    if (acc < 66) return;
    const dt = acc; acc = 0;
    ang += 0.02;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    x += ux * SP * dt; y += uy * SP * dt;
    /* stay round the square: a circle of ~600 px */
    if (Math.hypot(x - ARRIVAL.x, y - ARRIVAL.y) > 600) { x = ARRIVAL.x; y = ARRIVAL.y; await send(room, p, mv(x, y)); return; }
    await send(room, p, mv(x, y, ux * SP * 1000 / 60 * 100, uy * SP * 1000 / 60 * 100));
  }, FAST);
  const w = mine(state, 'cg_walk', w0);
  check('2. walking BroTown for 3 minutes writes nothing of yours', w.length === 0, byPrefix(w));
}

/* ── 3. regenerating ───────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  await join(room, 'cg_regen');
  const ps = room.playerState.cg_regen;
  ps.hp = Math.round((ps.maxHp || 100) * 0.5); ps.stamina = 10; ps.mana = 10;
  const w0 = state.writes.length;
  const MS = 60000;
  await run(room, tickFn, MS);
  const w = mine(state, 'cg_regen', w0).filter((k) => k.startsWith('rpg:'));
  const lim = Math.ceil(MS / room.REGEN_SAVE_MS) + 1;
  check(`3. regenerating for a minute writes your record at most once a REGEN_SAVE_MS (${w.length}, at most ${lim}), and that is 10 s`,
    w.length <= lim && w.length >= 1 && room.REGEN_SAVE_MS >= 10000, { n: w.length, lim, REGEN_SAVE_MS: room.REGEN_SAVE_MS });
}

/* ── 4. a monster's hits ───────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  await join(room, 'cg_hit');
  const ps = room.playerState.cg_hit;
  const w0 = state.writes.length;
  const MS = 60000;
  let since = 0, hits = 0;
  await run(room, tickFn, MS, async () => {
    since += room.TICK_RATE;
    if (since < 1500) return;
    since = 0;
    /* what _monsterStrikePlayer does with the hit's outcome: HP down, then
       the coalesced save (index.js) -- kept out of the near-death band,
       where every hit saves at once by design */
    ps.hp = Math.max(Math.ceil((ps.maxHp || 100) * 0.6), (ps.hp || 100) - 3);
    hits++;
    room._saveRpgVitals('cg_hit', ps);
  });
  const w = mine(state, 'cg_hit', w0).filter((k) => k.startsWith('rpg:'));
  const lim = Math.ceil(MS / room.REGEN_SAVE_MS) + 1;
  check(`4. ${hits} hits in a minute write your record at most once a REGEN_SAVE_MS (${w.length}, at most ${lim})`, w.length <= lim, { n: w.length, lim });
  /* and in the band, every hit at once: the carve-out that keeps it honest */
  ps.hp = Math.floor((ps.maxHp || 100) * room.HP_URGENT_SAVE_FRAC);
  const w1 = state.writes.length;
  room._saveRpgVitals('cg_hit', ps); room._saveRpgVitals('cg_hit', ps);
  check('4b. ...but near death (at or under HP_URGENT_SAVE_FRAC) every hit saves at once', mine(state, 'cg_hit', w1).length === 2, mine(state, 'cg_hit', w1));
}

/* ── 5. a kill ─────────────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  /* the crimson cape's "first three" (eventcapes.js) saves a winning kill a
     second time, at once, on purpose -- a prize, not what a kill costs; off
     here (the suite's own lever), so the dice cannot hand one out */
  room._eventLive = false;
  await join(room, 'cg_kill');
  const ps = room.playerState.cg_kill;
  /* a few ticks so the Wheel's monsters stand */
  await run(room, tickFn, 2000);
  const pts = (WHEEL_SPAWNS.frost && WHEEL_SPAWNS.frost.points) || [];
  const live = () => (room.monsters.wheel || []).filter((m) => m && m.alive);
  const kill = (m) => {
    ps.x = m.x + 20; ps.y = m.y; ps.lastMoveAt = undefined;
    m.dmgByPlayer = Object.create(null);
    m.dmgByPlayer.cg_kill = m.maxHp || 1;
    m.hp = 0;
    room._resolveMonsterKill('wheel', m, 'cg_kill', ps, 'melee');
  };
  const ms = live();
  check('5 (guard). the Wheel has monsters to kill', ms.length >= 3 && pts.length > 0, { n: ms.length });
  if (ms.length >= 3) {
    const w0 = state.writes.length;
    kill(ms[0]);
    const first = mine(state, 'cg_kill', w0);
    NOW += 5000;
    const w1 = state.writes.length;
    kill(ms[1]);
    const second = mine(state, 'cg_kill', w1);
    /* v2.3.3527: the FIRST kill a character ever makes is First Blood
       (achievements.js), one row of its own, once a character -- so the first
       kill may write three (codex, achv, rpg); the next writes no achv row */
    check(`5. a kill writes your record once (the first kill ${first.length} rows: ${Object.entries(byPrefix(first)).map((e) => e.join(' ')).join(', ')}; the next ${second.length})`,
      first.filter((k) => k.startsWith('rpg:')).length === 1 && first.length <= 3
      && first.filter((k) => !k.startsWith('rpg:') && !k.startsWith('codex:') && !k.startsWith('achv:')).length === 0
      && second.filter((k) => k.startsWith('rpg:')).length === 1 && second.length <= 2
      && second.filter((k) => k.startsWith('achv:')).length === 0, { first, second });
    /* v2.3.3305: ...and so does a melee kill that HEALS you.  The monster
       hurt you, so the kill's lifesteal refunds it: the heal used to run
       after the recipients loop and save the whole record a second time
       (every one of a fighter's melee kills in the cost audit) */
    {
      const m = live()[0];
      NOW += 5000;
      ps.maxHp = ps.maxHp || 100;
      ps.hp = Math.max(1, ps.maxHp - 50);
      ps.dmgFromMonster = { [m.id]: 40 };
      const hp0 = ps.hp;
      const w3 = state.writes.length;
      kill(m);
      const healed = mine(state, 'cg_kill', w3);
      const saved = state.store.get('rpg:cg_kill');
      check(`5c. a melee kill that heals you writes your record once too (${healed.filter((k) => k.startsWith('rpg:')).length}), the healed health in it`,
        ps.hp > hp0 && healed.filter((k) => k.startsWith('rpg:')).length === 1 && !!saved && saved.hp === ps.hp,
        { rows: healed, hp: [hp0, ps.hp, saved && saved.hp] });
    }
    /* the codex at most once a SAVE_MS: ten kills of a kind it knows inside it */
    const w2 = state.writes.length;
    let n = 0;
    for (const m of live().slice(0, 10)) { NOW += 1000; kill(m); n++; }
    const codex = mine(state, 'cg_kill', w2).filter((k) => k.startsWith('codex'));
    check(`5b. ${n} more kills inside a minute: the codex is written at most once a SAVE_MS (${codex.length}), and that is a minute`,
      codex.length <= Math.ceil((n * 1000) / CODEX.SAVE_MS) + 1 && CODEX.SAVE_MS >= 60000, { codex, SAVE_MS: CODEX.SAVE_MS });
  }
}

/* ── 6. gathering ──────────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  const p = await join(room, 'cg_gath');
  const ps = room.playerState.cg_gath;
  ps.inventory = Object.assign(ps.inventory || {}, { woodcutting_axe: 1, mining_pickaxe: 1, fishing_pole: 1 });
  await run(room, tickFn, 2000);
  const nodes = () => (room.nodes.wheel || []).filter((n) => n && n.alive && (n.tierLvl || 1) <= 1);
  check('6 (guard). the commons have nodes', nodes().length > 0, { n: (room.nodes.wheel || []).length });
  const w0 = state.writes.length;
  const MS = 6 * 60000;
  let since = 0, strikes = 0, node = null;
  const bagBefore = JSON.stringify(ps.inventory);
  await run(room, tickFn, MS, async (dt) => {
    since += dt;
    if (since < 2000) return;
    since = 0;
    if (!node || !node.alive) {
      const n = nodes()[0];
      if (!n) return;
      node = n;
      ps.x = n.x + 10; ps.y = n.y + 10; ps.lastMoveAt = undefined;
      await send(room, p, mv(ps.x, ps.y));
    }
    strikes++;
    await send(room, p, { type: 'node_strike', payload: { id: node.id, zone: 'wheel', accuracy: 'good' } });
  }, FAST);
  const w = mine(state, 'cg_gath', w0);
  const bot = w.filter((k) => k.startsWith('botstat:'));
  const rpg = w.filter((k) => k.startsWith('rpg:'));
  const lim = Math.ceil(MS / BOTFP.PUT_MIN_MS) + 1;
  check(`6. ${strikes} strikes in 6 minutes: the bot statistics written at most once a PUT_MIN_MS (${bot.length}, at most ${lim})`,
    bot.length <= lim && BOTFP.PUT_MIN_MS === 300000, { bot: bot.length, lim, PUT_MIN_MS: BOTFP.PUT_MIN_MS });
  check(`6b. ...your record at most once a strike (${rpg.length} for ${strikes}), and the harvests landed`,
    rpg.length <= strikes && rpg.length > 0 && JSON.stringify(ps.inventory) !== bagBefore, { rpg: rpg.length, strikes });
  /* and the statistics are not lost when you go: the close writes them */
  const w1 = state.writes.length;
  await room.webSocketClose(p.ws, 1000, 'bye', true);
  check('6c. ...and leaving writes them at once', mine(state, 'cg_gath', w1).some((k) => k.startsWith('botstat:')), mine(state, 'cg_gath', w1));
}

/* ── 7. joining ────────────────────────────────────────────────────────── */
{
  const { room, state } = await makeRoom();
  const w0 = state.writes.length;
  /* v2.3.5610: with its key, as every phone of the game joins (a keyless join is a guest's: 7c) */
  const p = await join(room, 'cg_new', 'p-cg_new');
  const fresh = mine(state, 'cg_new', w0);
  check(`7. a new character's join and arrival in the Wheel: ${fresh.length} rows (${Object.entries(byPrefix(fresh)).map((e) => e.join(' ')).join(', ')}), at most 6`,
    fresh.length <= 6, fresh);
  await room.webSocketClose(p.ws, 1000, 'bye', true);
  NOW += 60000;
  const w1 = state.writes.length;
  await join(room, 'cg_new', 'p-cg_new');
  const again = mine(state, 'cg_new', w1);
  check(`7b. coming back the same day: ${again.length} rows (${Object.entries(byPrefix(again)).map((e) => e.join(' ')).join(', ') || 'none'}), at most 4`,
    again.length <= 4, again);
  /* v2.3.5610: a guest's (no key, nothing on file): its join and arrival write
     nothing of its own; a guest that left having done nothing, only the bot
     signals' botstat (guestlazy.js; red team RT-1 N6: it was 5 rows, 4 for good) */
  const w2 = state.writes.length;
  const g = await join(room, 'cg_guest');
  const gj = mine(state, 'cg_guest', w2);
  await room.webSocketClose(g.ws, 1000, 'bye', true);
  const gl = mine(state, 'cg_guest', w2).filter((k) => k.indexOf('botstat:') !== 0);
  check(`7c. a guest's join and arrival: ${gj.length} rows (${Object.entries(byPrefix(gj)).map((e) => e.join(' ')).join(', ') || 'none'}), and leaving having done nothing ${gl.length} more but its botstat, at most 0`,
    gj.length === 0 && gl.length === 0, { gj, gl });
}

/* ── 8. the room's own ─────────────────────────────────────────────────── */
{
  const { room, tickFn, state } = await makeRoom();
  const p = await join(room, 'cg_room');
  const w0 = state.writes.length;
  let since = 0;
  /* the player keeps a thumb on the game (a look with aw 0 every 30 s, as
     the quiet phone sends it), so the room stays awake the whole time */
  await run(room, tickFn, 10 * 60000, async (dt) => { since += dt; if (since >= 10000) { since = 0; await send(room, p, mv(ARRIVAL.x, ARRIVAL.y + ((NOW / 10000) % 2 ? 4 : 0))); } }, FAST);
  const theirs = state.writes.slice(w0).filter((k) => k.indexOf('cg_room') < 0);
  /* v2.3.6000 (card CS): `seathold` is ON by default (the owner, 2026-11-17:
     "I think turn all of them on then we monitor usage cost"): the roster (`seats`) is written when who is in changes, at most
     every 15 s (here 2: the join, and the room emptying).  The line is the
     old 5 for everything else, and at most 2 for the roster: 7 in all, the
     2 named, never a silent raise (CLAUDE.md) */
  const seats = theirs.filter((k) => k === 'seats').length;
  check(`8. the room's own writes in 10 minutes with one player in it: ${theirs.length} (${Object.entries(byPrefix(theirs)).map((e) => e.join(' ')).join(', ') || 'none'}), at most 5 and the roster's 2 (\`seathold\`, v2.3.6000)`,
    theirs.length - seats <= 5 && seats <= 2, byPrefix(theirs));
}

/* ── 9. a tap a script can repeat ─────────────────────────────────────── */
/* v2.3.3293.  At the flood budget's ~110 messages a second, under its close
   line; the free plan's 100,000 rows a day are ~15 minutes of one of these. */
{
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_shield');
  const ps = room.playerState.cg_shield;
  ps.shield = { name: 'Training Shield', gearBase: 'shield_wood', tierMult: 1, tier: 'common' };
  ps.shieldStash = [];
  const sig = shieldSig(ps.shield);
  const w0 = state.writes.length;
  for (let i = 0; i < 200; i++) {
    NOW += 9;
    await send(room, p, { type: 'shield_wear', payload: i % 2 ? { sig } : { none: true } });
  }
  const rows = mine(state, 'cg_shield', w0).filter((k) => k.startsWith('rpg:')).length;
  check(`9a. a shield on and off 200 times in 2 s writes the record ${rows} times, at most PACE.RPG's burst (${PACE.RPG.BURST}) -- it wrote 200`,
    rows <= PACE.RPG.BURST, byPrefix(mine(state, 'cg_shield', w0)));
  check('9a. ...and the arm is still what the last report said (the starter shield)', !!ps.shield && shieldSig(ps.shield) === sig && ps.shieldStash.length === 0, { shield: ps.shield, bag: ps.shieldStash });
  check('9a. ...and the record is marked to be written (the regen drain or the close flush)', ps._regenDirty === true);
}
{
  const { room, state } = await makeRoom();
  const a = await join(room, 'cg_ta');
  const b = await join(room, 'cg_tb');
  await send(room, a, { type: 'trade2_open', payload: { target: 'cg_tb' } });
  await send(room, b, { type: 'trade2_open', payload: { target: 'cg_ta' } });
  const psA = room.playerState.cg_ta;
  psA.weaponStash = [{ type: 'sword', gearBase: 'iron', tier: 'common', tierMult: 1, name: 'A-blade' }];
  const staged = () => { const s = room._t2SessionFor('cg_ta'); return (s && s.weapons && s.weapons.cg_ta) || []; };
  const w0 = state.writes.length;
  let moved = 0;
  for (let i = 0; i < 50; i++) {
    NOW += 9;
    const before = staged().length;
    await send(room, a, { type: 'trade2_stage_weapon', payload: { stashIdx: 0 } });
    if (staged().length > before) moved++;
    NOW += 9;
    const w = staged()[0];
    if (w) {
      await send(room, a, { type: 'trade2_unstage_weapon', payload: { seq: w.seq } });
      if (!staged().length) moved++;
    }
  }
  const rows = mine(state, 'cg_ta', w0).length;
  check('9b. the trade window took a weapon in and out (guard: the lane works)', moved >= 2, moved);
  check(`9b. 100 stage / unstage messages in ~1 s move it ${moved} times, at most PACE.T2WPN's burst (${PACE.T2WPN.BURST})`, moved <= PACE.T2WPN.BURST, moved);
  check(`9b. ...and write ${rows} rows (${Object.entries(byPrefix(mine(state, 'cg_ta', w0))).map((e) => e.join(' ')).join(', ')}), at most 3 a move -- it wrote ~250`,
    rows <= 3 * PACE.T2WPN.BURST, byPrefix(mine(state, 'cg_ta', w0)));
  const inStash = (psA.weaponStash || []).length, inTrade = staged().length;
  check('9b. ...and the weapon is in exactly one place, the stash or the window', inStash + inTrade === 1, { inStash, inTrade });
}
{
  /* v2.3.3527: the title on your card (achievements.js _achvTitle) -- one
     row a change, refused past its burst, never held */
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_title');
  const ps = room.playerState.cg_title;
  room._achvGrant('cg_title', ps, 'first_blood');
  room._achvGrant('cg_title', ps, 'combat_10');
  const w0 = state.writes.length;
  for (let i = 0; i < 200; i++) {
    NOW += 9;
    await send(room, p, { type: 'achv_title', payload: { id: i % 2 ? 'first_blood' : 'combat_10' } });
  }
  const rows = mine(state, 'cg_title', w0).length;
  check(`9c. a title changed 200 times in 2 s writes ${rows} rows (${Object.entries(byPrefix(mine(state, 'cg_title', w0))).map((e) => e.join(' ')).join(', ') || 'none'}), at most PACE.ACHVT's burst (${PACE.ACHVT.BURST})`,
    rows >= 1 && rows <= PACE.ACHVT.BURST, byPrefix(mine(state, 'cg_title', w0)));
}

/* ── 10. a gem into a weapon (v2.3.3513, weapongem.js) ──────────────────── */
/* One row a gem set, saved before its answer (handoff rule 10: the gem and the
   XP are things a player sees); a refusal writes nothing, however fast. */
{
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_gem');
  const ps = room.playerState.cg_gem;
  ps.weapon = { type: 'greatsword', tier: 'common', tierMult: 1.12, gearBase: 'copper', name: 'copper greatsword', element1: null, element2: null, isVolatile: false };
  ps.lifeSkills = ps.lifeSkills || {};
  ps.lifeSkills.gems = { polished_flame: 1 };
  const w0 = state.writes.length;
  NOW += 50;
  await send(room, p, { type: 'weapon_gem', payload: { slot: 'weapon', gem: 'flame' } });
  const set = mine(state, 'cg_gem', w0);
  check(`10. a gem set into a weapon writes the record once (${set.length} row(s): ${set.join(', ')})`,
    ps.weapon.element1 === 'flame' && set.filter((k) => k.startsWith('rpg:')).length === 1 && set.length <= 1, set);
  const w1 = state.writes.length;
  for (let i = 0; i < 100; i++) {
    NOW += 9;
    await send(room, p, { type: 'weapon_gem', payload: { slot: 'weapon', gem: 'flame' } });
  }
  const refused = mine(state, 'cg_gem', w1);
  check(`10. ...and 100 refused asks in ~1 s write ${refused.length} rows (none)`, refused.length === 0, byPrefix(refused));
}

/* ── 11. one ore a bar, one log a hardened wood (v2.3.3981) ────────────── */
/* The one-to-one makes five times the bars from the same ore, never five
   times the rows: "All" is one message and one row however many it makes
   (smelting.js, hardenedwood.js), and an ask the bag cannot pay for writes
   nothing, however fast. */
{
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_smelt');
  const ps = room.playerState.cg_smelt;
  ps.inventory.ore_copper_ore = 50;
  ps.inventory.wood_pine_log = 50;
  NOW += 50;
  let w0 = state.writes.length;
  await send(room, p, { type: 'smelt_bar', payload: { barKey: 'bar_copper', count: 50 } });
  const smelt = mine(state, 'cg_smelt', w0);
  check(`11. smelting all 50 ore into 50 bars writes the record once (${smelt.length} row(s): ${smelt.join(', ')})`,
    ps.inventory.bar_copper === 50 && smelt.filter((k) => k.startsWith('rpg:')).length === 1 && smelt.length <= 1, { inv: ps.inventory, smelt });
  NOW += 50;
  w0 = state.writes.length;
  await send(room, p, { type: 'make_hardened_wood', payload: { key: 'hardened_pine', count: 50 } });
  const hw = mine(state, 'cg_smelt', w0);
  check(`11. ...and 50 logs into 50 hardened pine the same (${hw.length} row(s))`,
    ps.inventory.hardened_pine === 50 && hw.filter((k) => k.startsWith('rpg:')).length === 1 && hw.length <= 1, { inv: ps.inventory, hw });
  const w1 = state.writes.length;
  for (let i = 0; i < 100; i++) {
    NOW += 9;
    await send(room, p, { type: i % 2 ? 'smelt_bar' : 'make_hardened_wood', payload: i % 2 ? { barKey: 'bar_copper' } : { key: 'hardened_pine' } });
  }
  const refused = mine(state, 'cg_smelt', w1);
  check(`11. ...and 100 asks with no ore or logs left write ${refused.length} rows (none)`, refused.length === 0, byPrefix(refused));
}

/* ── 12. v2.3.4036: the rare fish (fishlog.js) ─────────────────────────── */
{
  const { FISHLOG, FISHLOG_KEY } = await import('../src/fishlog.js');
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_fish');
  const ps = room.playerState.cg_fish;
  ps.inventory = {};
  /* v2.3.6958: 12a-c are the catch counted to weigh at Inspect -- the way
     with `fishcatchweigh: false` (and every fish caught before it); 12d-e
     the fish weighed at the catch, the default */
  room._liveFlags = { fishcatchweigh: false };
  const w0 = state.writes.length;
  /* a fish every 5 s for 6 minutes, as a quick angler lands them */
  let caught = 0;
  for (let i = 0; i < 72; i++) { NOW += 5000; room._fishCatch('cg_fish', ps, 'fish_trout', 1); caught++; }
  const logs = mine(state, 'cg_fish', w0).filter((k) => k.startsWith('fishlog:'));
  const lim = Math.ceil((72 * 5000) / FISHLOG.SAVE_MS) + 1;
  check(`12a. ${caught} fish in 6 minutes: the fish log written at most once a SAVE_MS (${logs.length}, at most ${lim}), and that is a minute`,
    logs.length <= lim && FISHLOG.SAVE_MS >= 60000, { logs: logs.length, lim });
  /* Inspect tapped 200 times: a weigh-in a catch at most */
  const w1 = state.writes.length;
  ps.inventory.fish_trout = 1;
  const book = room._fishlogOf('cg_fish');
  const toWeigh = book.rec.u.fish_trout || 0;
  for (let i = 0; i < 200; i++) { NOW += 9; await send(room, p, { type: 'fish_inspect', payload: { key: 'fish_trout' } }); }
  const rows = mine(state, 'cg_fish', w1).filter((k) => k === FISHLOG_KEY('cg_fish')).length;
  check(`12b. Inspect 200 times with ${toWeigh} catches to weigh writes the log ${rows} times, no more than the catches`,
    rows <= toWeigh && rows > 0 && !room._fishlogOf('cg_fish').rec.u.fish_trout, { rows, toWeigh });
  const w2 = state.writes.length;
  for (let i = 0; i < 50; i++) { NOW += 9; await send(room, p, { type: 'fish_inspect', payload: { key: 'fish_trout' } }); }
  check('12c. ...and once all are weighed, more taps write nothing', state.writes.length === w2, state.writes.slice(w2));

  /* v2.3.6958 (card OG part 37): weighed AT THE CATCH.  An ordinary catch
     writes nothing of its own (its weight is said, not kept); a personal best
     writes the log once, and the board once if it places.  The dice are a
     fixed sequence of ordinary rolls (an LCG), so the count is the same every
     run: the bests of 72 fish (about ln 72, 4 or 5). */
  room._liveFlags = {};
  let seed = 12345;
  room._fishDice = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const p2 = await join(room, 'cg_fish2');
  const ps2 = room.playerState.cg_fish2;
  ps2.inventory = {};
  const w3 = state.writes.length;
  let bests = 0, weighed = 0;
  for (let i = 0; i < 72; i++) {
    NOW += 5000;
    const out = room._fishCatch('cg_fish2', ps2, 'fish_trout', 1);
    if (out && out.g > 0) weighed++;
    if (out && out.nb) bests++;
  }
  await Promise.resolve(); await new Promise((r) => setTimeout(r, 0));   /* the board's first read, then its entry */
  const logs2 = mine(state, 'cg_fish2', w3).filter((k) => k.startsWith('fishlog:')).length;
  const boards2 = state.writes.slice(w3).filter((k) => k === FISHLOG.BOARD_KEY).length;
  check(`12d. ${weighed} fish weighed at the catch in 6 minutes write the log once a personal best: ${logs2} rows for ${bests} bests (the old way: up to ${lim})`,
    weighed === 72 && logs2 === bests && bests >= 1 && bests <= lim, { weighed, bests, logs2, lim });
  check(`12e. ...the board at most once a best (${boards2}), and Inspect on a fish weighed at its catch writes nothing`,
    boards2 <= bests && (await (async () => {
      ps2.inventory.fish_trout = 3;
      const w4 = state.writes.length;
      for (let i = 0; i < 20; i++) { NOW += 9; await send(room, p2, { type: 'fish_inspect', payload: { key: 'fish_trout' } }); }
      return state.writes.length === w4;
    })()), { boards2 });
  delete room._fishDice;
  void p2;
}

/* ── 13. v2.3.4384: a dead player's pile, saved (deathpile.js) ──────────── */
{
  const { DEATHPILE } = await import('../src/deathpile.js');
  const { room, state } = await makeRoom();
  await join(room, 'cg_die');
  const ps = room.playerState.cg_die;
  ps.inventory = { wood_pine: 5, fish_trout: 2 };
  const w0 = state.writes.length;
  room._handlePlayerDeath(ps, 'cg_die', 'monster');
  const died = mine(state, 'cg_die', w0);
  const rowsAtDeath = died.filter((k) => k.startsWith(DEATHPILE.PREFIX)).length;
  check(`13a. a death writes its pile's row once (${rowsAtDeath}) beside your record (${died.filter((k) => k.startsWith('rpg:')).length}): ${died.length} rows in all, at most 4`,
    rowsAtDeath === 1 && died.length <= 4, byPrefix(died));
  const pile = (room.loot[ps.z] || []).find((p) => p.isDeathDrop);
  /* the owner, stood up, takes it back */
  ps.dying = false; ps.dead = false; ps.hp = ps.maxHp || 100; ps.x = pile.x; ps.y = pile.y;
  const sess = [...room.sessions.values()].find((x) => x.id === 'cg_die');
  const w1 = state.writes.length;
  room._handleLootPickup(sess, { lootId: pile.lootId, zone: pile.zone });
  const took = mine(state, 'cg_die', w1);
  check(`13b. taking it back writes your record once and deletes the row once (${took.length} rows, at most 2)`,
    took.length <= 2 && took.filter((k) => k.startsWith(DEATHPILE.PREFIX)).length === 1, byPrefix(took));
  /* another death, left to run out: one delete when it goes */
  NOW += room.DEATH_REDROP_GRACE_MS + 1000;   /* past the pickup's shield (_deathRecoveryShield) */
  ps.inventory = { wood_pine: 1 };
  room._handlePlayerDeath(ps, 'cg_die', 'monster');
  const w2 = state.writes.length;
  NOW += room.DEATH_PILE_TOTAL_MS + 1000;
  room._tickLoot();
  const ran = mine(state, 'cg_die', w2).filter((k) => k.startsWith(DEATHPILE.PREFIX));
  check(`13c. a pile left to run out deletes its row once (${ran.length})`, ran.length === 1, ran);
}

/* ── 14. v2.3.4401: a refused quest tap is answered, and writes nothing ──── */
{
  const { room, state } = await makeRoom();
  const p = await join(room, 'cg_quest');
  const ps = room.playerState.cg_quest;
  ps._quests = Object.assign(Object.create(null), { mayor_2: 'active' });
  ps._questKills = Object.create(null);
  const w0 = state.writes.length;
  for (let i = 0; i < 50; i++) {
    await send(room, p, { type: 'quest_turn_in', payload: { questId: 'mayor_2', xpCat: 'sword' } });   /* objective unmet */
    await send(room, p, { type: 'quest_accept', payload: { questId: 'mayor_2' } });                    /* already taken */
  }
  const rows = mine(state, 'cg_quest', w0);
  check(`14. 100 refused quest taps (each answered, quest-echo.test) write nothing (${rows.length})`, rows.length === 0, byPrefix(rows));
}

/* ── 15. v2.3.5080: the day's book (daybook.js) ──────────────────────────── */
/* One put a pace while anything is added: the owner asked that server costs
   not go up, so the book is the one new row of the grand plan's step 10.4
   (card E), and this is its line. */
{
  const { room, tickFn, state } = await makeRoom();
  const p = await join(room, 'cg_book');
  /* v2.3.5124: an awake room adds its own row to the book every minute
     (roomrow.js, card A): off here, so nothing is added; roomrow.test holds
     the row itself to the book's pace */
  room._liveFlags = Object.assign(room._liveFlags || {}, { roomrow: false });
  const w0 = state.writes.length;
  await run(room, tickFn, 10 * 60000, null, FAST);
  const none = state.writes.slice(w0).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  check(`15a. a room awake 10 minutes with nothing added to the book writes no book row (${none.length})`, none.length === 0 && !!p, none);
  const w1 = state.writes.length;
  /* every tick adds to two parts, as card A's room row and the economy's part will */
  await run(room, tickFn, 60 * 60000, async () => {
    bookAdd(room, 'room', { tick: { n: 1 } }, NOW);
    bookAdd(room, 'econ', { mint: { gold: 1 } }, NOW);
    if (room._daybook && room._daybook.putting) await room._daybook.putting;
  }, FAST);
  const rows = state.writes.slice(w1).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  /* the line is a number, not the pace's constant: a faster pace must fail
     here, not move the line with it (the plan's rule 8, a break proof:
     PACE_MS at one minute writes 60) */
  const line = 13;
  check(`15b. an hour of adds on every tick writes the book ${rows.length} times, at most ${line} (one a 5-minute pace, and the worker's first)`, rows.length >= 1 && rows.length <= line, byPrefix(rows));
}
/* v2.3.5124 (card A, sitting 5's review): the room's last one out writes
   the book at once (roomrow.js) -- only after a join, and at the book's
   pace on the whole.  An hour of sockets opened and closed into the room,
   none joining, and of a player joining, playing a few seconds and
   leaving, every ten seconds each, the room row on and the tick running:
   the book's rows, the door's and the last one out's together. */
{
  const { room, tickFn, state } = await makeRoom();
  const w0 = state.writes.length;
  const end = NOW + 60 * 60000;
  let joins = 0;
  while (NOW < end) {
    const s = fakeWs();
    room.sessions.set(s, baseSession());
    await run(room, tickFn, 1000, null, FAST);
    await room.webSocketClose(s, 1000, 'bye', true);
    await run(room, tickFn, 4000, null, 1000);
    const p = await join(room, 'cg_lastout');
    joins++;
    await run(room, tickFn, 3000, null, FAST);
    await room.webSocketClose(p.ws, 1000, 'bye', true);
    for (let i = 0; i < 4 && room._daybook && room._daybook.putting; i++) await room._daybook.putting;
    await run(room, tickFn, 2000, null, 1000);
  }
  const rows = state.writes.slice(w0).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  /* a number, not the constants (rule 8): three in hand, twelve paces, and
     the debt a running put can leave (the hand's floor).  Break proof: the
     hand's line dropped from roomrow.js writes the book 354 times */
  const line = 18;
  check(`15c. an hour of sockets that never join and of ${joins} joins and leaves writes the book ${rows.length} times, at most ${line} (no write without a join; the book's pace on the whole)`, rows.length >= 1 && rows.length <= line, byPrefix(rows));
}

/* v2.3.5287 (card R PR 8): the storage's size rides the book's own puts --
   15b's hour again, the storage reporting its size: the same line, and the
   size read once (a riding part, once a worker's life a day; break proof:
   `b.sizedDay = today;` deleted from storeSizeRide reads it at all 12
   puts). */
{
  const { room, tickFn, state } = await makeRoom();
  let asked = 0;
  Object.defineProperty(state.storage, 'sql', { value: { get databaseSize() { asked++; return 5 * 1048576; } } });
  await join(room, 'cg_size');
  room._liveFlags = Object.assign(room._liveFlags || {}, { roomrow: false });
  const w1 = state.writes.length;
  await run(room, tickFn, 60 * 60000, async () => {
    bookAdd(room, 'room', { tick: { n: 1 } }, NOW);
    bookAdd(room, 'econ', { mint: { gold: 1 } }, NOW);
    if (room._daybook && room._daybook.putting) await room._daybook.putting;
  }, FAST);
  const rows = state.writes.slice(w1).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  const line = 13;
  check(`15d. the hour again with the storage's size read: the book written ${rows.length} times, at most ${line}, and the size read ${asked} time(s) (once a worker's life a day)`, rows.length >= 1 && rows.length <= line && asked === 1, { rows: byPrefix(rows), asked });
}

/* v2.3.5193 (card K PR 8): the send door's counts ride the book's own
   puts -- a joined player's ticks are sent the whole time.  Ten minutes of
   sends alone (the room row off) write no book row; 15b's hour with them
   writes no more than its line, and the stored day carries the frames
   (break proof: sendRide without its "nothing of today's going out" guard,
   with bookMaybePut after its add, writes the book at every pace of sends) */
{
  const { room, tickFn, state } = await makeRoom();
  await join(room, 'cg_send');
  room._liveFlags = Object.assign(room._liveFlags || {}, { roomrow: false });
  const w0 = state.writes.length;
  await run(room, tickFn, 10 * 60000, null, FAST);
  const none = state.writes.slice(w0).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  const sent = room._sendTally && room._sendTally.get('tick');
  check(`15e. ten minutes of sends alone (${sent ? sent[0] : 0} tick frames) write no book row (${none.length})`, none.length === 0 && !!sent && sent[0] > 0, none);
  const w1 = state.writes.length;
  await run(room, tickFn, 60 * 60000, async () => {
    bookAdd(room, 'room', { tick: { n: 1 } }, NOW);
    if (room._daybook && room._daybook.putting) await room._daybook.putting;
  }, FAST);
  const rows = state.writes.slice(w1).filter((k) => k.startsWith(DAYBOOK.PREFIX));
  const line = 13;
  let carried = false;
  for (const [k, v] of state.store) if (String(k).startsWith(DAYBOOK.PREFIX) && v && v.send && v.send.tick) carried = true;
  check(`15e. the hour with every tick sent: the book written ${rows.length} times, at most ${line}, the frames carried in it`, rows.length >= 1 && rows.length <= line && carried, byPrefix(rows));
}

/* ── 16. v2.3.5092: the transfer ledger (xfer.js) ─────────────────────────── */
/* One row a settlement, none a kill (the owner's yes, call 13): the line is a
   number a trade, not the ledger's own count of what it carried */
{
  const { room, state } = await makeRoom();
  const a = await join(room, 'cg_xfa');
  const b = await join(room, 'cg_xfb');
  room.playerState.cg_xfa.coins = 500;
  const w0 = state.writes.length;
  for (let i = 0; i < 5; i++) {
    await send(room, a, { type: 'trade2_open', payload: { target: 'cg_xfb' } });
    await send(room, b, { type: 'trade2_open', payload: { target: 'cg_xfa' } });
    await send(room, a, { type: 'trade2_set', payload: { offer: { _gold: 10 } } });
    await send(room, a, { type: 'trade2_ready', payload: { ready: true } });
    await send(room, b, { type: 'trade2_ready', payload: { ready: true } });
    NOW += 3000;
    await send(room, a, { type: 'trade2_confirm' });
    await send(room, b, { type: 'trade2_confirm' });
    NOW += 1000;
  }
  const rows = state.writes.slice(w0).filter((k) => k.startsWith(XFER.PREFIX));
  check(`16a. five trades write the ledger ${rows.length} times: one row a settlement`, rows.length === 5 && room.playerState.cg_xfb.coins >= 50, { rows: byPrefix(rows), b: room.playerState.cg_xfb.coins });
  /* a kill: A, marked as hit by B, dies to B in No man's land */
  const ps = room.playerState.cg_xfa;
  ps._nmlLastHitBy = 'cg_xfb'; ps._nmlLastHitAt = NOW;
  const before = ps.coins;
  const w1 = state.writes.length;
  room._nmlOnDeath(ps, 'cg_xfa', 'pvp:cg_xfb');
  await new Promise((r) => setTimeout(r, 5));
  const none = state.writes.slice(w1).filter((k) => k.startsWith(XFER.PREFIX));
  check(`16b. a kill that moves a purse (${before}) to the killer writes no ledger row (${none.length})`, none.length === 0 && before > 0 && ps.coins === 0, { none, coins: ps.coins });
}

/* ── 17. v2.3.5089: an arena match's settlement ─────────────────────────────── */
/* The plan is one record a match (the gatekeeper's sitting 9: it was written
   onto every stake, 5 puts became 7 in a 1 v 1, 32 became 52 in a 10 v 10).
   The line is a number: a plan written per stake again must fail here. */
{
  const { room, state } = await makeRoom();
  const W = 'cg_ar_w', C = 'cg_ar_c', D = 'cg_ar_d';
  for (const [sp, tg] of [[C, W], [D, 'cg_ar_l']]) {
    state.store.set('arena_stake:cg-t:cg-m:' + sp, { tid: 'cg-t', matchId: 'cg-m', sponsorId: sp, targetId: tg, amount: 100, ts: NOW });
  }
  const puts = [];
  const real = state.storage.put;
  state.storage.put = function (k, v) { if (k && typeof k === 'object') puts.push(...Object.keys(k)); else puts.push(k); return real.call(this, k, v); };
  room._liveFlags = Object.assign({}, room._liveFlags, { arenasettleplan: true });   /* sitting 10: on only by the owner's yes */
  await room._arenaSettleStakes('cg-t', 'cg-m', W);
  state.storage.put = real;
  /* v2.3.6000 (card CS): `xferescrow` is ON by default (the owner's word):
     one ledger row a losing stake (one here), on top of the line, counted
     apart so a plan per stake again still fails it */
  const line = 6;
  const ledger = puts.filter((k) => k.startsWith('xfer:')).length;
  check(`17. a 1 v 1 match's settlement writes ${puts.length} puts, at most ${line} (the old order's 5 and its plan) and its losing stake's ledger row (\`xferescrow\`, v2.3.6000)`, puts.length - ledger <= line && ledger === 1 && puts.filter((k) => k.startsWith('arena_settle:')).length === 1 && !puts.some((k) => k.startsWith('arena_stake:')), byPrefix(puts));
}

/* ── 18. a player's daily copy, `fullsnap` off and on (v2.3.5285) ─────────
   The numbers card R's Needs carries for the owner: keys read, rows written
   and bytes a copy, a player with a vault and a pet. */
{
  const measure = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const pid = 'cg_snap';
    const blob = { _v: 21, coins: 1200, level: 14, inventory: { copper_ore: 12, wood_oak: 30, fish_minnow: 8 }, weaponStash: [{ name: 'Blade', tier: 'iron' }] };
    state.store.set('rpg:' + pid, blob);
    state.store.set('bank:' + pid, { _v: 1, gold: 400, items: [{ key: 'iron_bar', n: 6 }, { key: 'fish_minnow', n: 20 }] });
    state.store.set('pets:' + pid, { v: 1, cap: 30, active: 'p_1', list: [{ id: 'p_1', kind: 'slime', lv: 3 }] });
    let reads = 0, bytes = 0;
    const g = state.storage.get, l = state.storage.list, pu = state.storage.put;
    state.storage.get = function (k) { reads += Array.isArray(k) ? k.length : 1; return g.call(this, k); };
    state.storage.list = async function (o) { const r = await l.call(this, o); reads += Math.max(1, r.size); return r; };
    state.storage.put = function (k, v) { if (typeof k === 'string' && k.startsWith('rpgsnap:')) bytes += JSON.stringify(v).length; return pu.call(this, k, v); };
    const w0 = state.writes.length;
    await room._rpgSnapshotMaybe(pid, blob);
    Object.assign(state.storage, { get: g, list: l, put: pu });
    return { reads, writes: state.writes.length - w0, bytes };
  };
  /* v2.3.6000 (card CS): ON by default (the owner, 2026-11-17: "I think turn all of them on then we monitor usage cost"); off is thrown */
  const off = await measure({ fullsnap: false });
  const on = await measure(null);
  console.log('     18. a daily copy: off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on));
  check(`18. fullsnap: false: a daily copy reads ${off.reads} keys and writes ${off.writes} rows, as before (at most 3 and 2)`, off.reads <= 3 && off.writes === 2, off);
  check(`18. fullsnap unset (on, the default since v2.3.6000): two keys more read (${on.reads}), no row more written (${on.writes}), the copy ${on.bytes - off.bytes} bytes bigger`, on.reads === off.reads + 2 && on.writes === off.writes && on.bytes > off.bytes, { off, on });
}

/* ── 19. a restart, `resetbook` off and on (v2.3.5285) ───────────────────── */
{
  const measure = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const pid = 'cg_reset';
    state.store.set('rpg:' + pid, { _v: 21, coins: 900, level: 5, inventory: { copper_ore: 3 } });
    state.store.set('bank:' + pid, { _v: 1, gold: 50, items: [] });
    const p = await join(room, pid);
    let reads = 0;
    const g = state.storage.get;
    state.storage.get = function (k) { reads += Array.isArray(k) ? k.length : 1; return g.call(this, k); };
    const w0 = state.writes.length;
    await send(room, p, { type: 'character_reset', payload: { confirm: true } });
    state.storage.get = g;
    const w = state.writes.slice(w0);
    return { reads, writes: w.length, gone: w.filter((k) => k === 'econ_gone').length, bank: w.filter((k) => k === 'bank:' + pid).length };
  };
  /* v2.3.6000 (card CS): ON by default (the owner's word); off is thrown */
  const off = await measure({ resetbook: false });
  const on = await measure(null);
  console.log('     19. a restart: off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on));
  check('19. resetbook: false: a restart writes no econ_gone', off.gone === 0 && off.bank === 1, off);
  check(`19. resetbook unset (on, the default since v2.3.6000): ONE row more written (${off.writes} -> ${on.writes}: econ_gone; the vault deleted once), at most two keys more read (${off.reads} -> ${on.reads})`,
    on.writes === off.writes + 1 && on.gone === 1 && on.bank === 1 && on.reads <= off.reads + 2, { off, on });
}

/* ── 20. a duel's pot, `xferescrow` off and on (v2.3.5290) ───────────────── */
{
  const measure = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const a = 'cg_duel_a', b = 'cg_duel_b';
    for (const id of [a, b]) state.store.set('rpg:' + id, { _v: 21, coins: 500, level: 5, inventory: {} });
    await join(room, a); await join(room, b);
    await room._interceptDuel(a, { type: 'duel_wager_request', payload: { target: b, fromName: 'A', wager: 40 } });
    await room._interceptDuel(b, { type: 'duel_accept', payload: { target: a, wager: 40 } });
    const w0 = state.writes.length;
    room._duelOnDeath(b, 'pvp:' + a);
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, xfer: w.filter((k) => k.startsWith('xfer:')).length, byPrefix: byPrefix(w) };
  };
  /* v2.3.6000 (card CS): ON by default (the owner's word); off is thrown */
  const off = await measure({ xferescrow: false });
  const on = await measure(null);
  console.log('     20. a duel\'s pot: off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on));
  check('20. xferescrow: false: a duel\'s pot writes no xfer: row', off.xfer === 0 && off.writes > 0, off);
  check(`20. xferescrow unset (on, the default since v2.3.6000): ONE row more (${off.writes} -> ${on.writes}), its xfer: row`, on.xfer === 1 && on.writes === off.writes + 1, { off, on });
}

/* ── 21. a match's stakes, `xferescrow` off and on (v2.3.5292) ─────────── */
{
  const measure = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const W = 'cg_as_w', L = 'cg_as_l';
    for (const id of [W, L]) state.store.set('rpg:' + id, { _v: 21, coins: 0, level: 5, inventory: {} });
    for (let i = 0; i < 5; i++) {
      const sid = 'cg_as_s' + i;
      state.store.set('rpg:' + sid, { _v: 21, coins: 0, level: 5, inventory: {} });
      state.store.set('arena_stake:cg-t:cg-m:' + sid, { tid: 'cg-t', matchId: 'cg-m', sponsorId: sid, targetId: i < 2 ? W : L, amount: 100, ts: Date.now() });
    }
    const w0 = state.writes.length;
    await room._arenaSettleStakes('cg-t', 'cg-m', W);
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, xfer: w.filter((k) => k.startsWith('xfer:')).length, byPrefix: byPrefix(w) };
  };
  /* v2.3.6000 (card CS): ON by default (the owner's word); off is thrown */
  const off = await measure({ xferescrow: false });
  const on = await measure(null);
  console.log('     21. a match\'s stakes (2 v 3): off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on));
  check('21. xferescrow: false: a match\'s stakes write no xfer: row', off.xfer === 0 && off.writes > 0, off);
  check(`21. xferescrow unset (on, the default since v2.3.6000): ONE row more a losing stake (${off.writes} -> ${on.writes}: 3), none a winning one`, on.xfer === 3 && on.writes === off.writes + 3, { off, on });
}

/* ── 22. a request's id, `reqstamp` off and on (v2.3.5194, reqonce.js) ───────
   A market order's id rides the order's own row; a request with no record of
   its own (a market cancel here) keeps its answer for the sitting and writes
   nothing more, unless `reqstamp` is on (the default since v2.3.6000, card
   CS): ONE stamp row a request. */
{
  const measure = async (flags, rid) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const a = 'cg_rq_a';
    state.store.set('rpg:' + a, { _v: 21, coins: 0, level: 5, inventory: {} });
    await join(room, a);
    room.playerState[a].weaponStash = [{ name: 'Cg Axe', tierMult: 1, dmg: 5 }];
    await room._mktEnsureIndex();
    const body = { type: 'sell', category: 'weapon', subtype: 'axe', tierKey: 'mythic', price: 300, playerId: a, stashIndex: 0 };
    const w0 = state.writes.length;
    const placed = rid ? await room._reqOnce(a, rid, () => room._mktPlaceOrder(body, rid), { record: true }) : await room._mktPlaceOrder(body);
    const id = placed && placed.order && placed.order.id;
    if (rid) await room._reqOnce(a, rid + 'c', () => room._mktCancelOrder(id, a));
    else await room._mktCancelOrder(id, a);
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, stamps: w.filter((k) => k.startsWith('oplog:rq:')).length, byPrefix: byPrefix(w) };
  };
  /* v2.3.6000 (card CS): ON by default (the owner's word); off is thrown */
  const plain = await measure({ reqstamp: false }, null);
  const off = await measure({ reqstamp: false }, 'rq-cg-1');
  const on = await measure(null, 'rq-cg-1');
  console.log('     22. a market order and its cancel: no id ' + JSON.stringify(plain) + ', an id ' + JSON.stringify(off) + ', reqstamp on ' + JSON.stringify(on));
  check('22. a request id with `reqstamp: false`: the rows of no id, no stamp row', off.writes === plain.writes && off.stamps === 0 && plain.writes > 0, { plain, off });
  check(`22. reqstamp unset (on, the default since v2.3.6000): ONE row more, the cancel's stamp (the order's id rides its own row) (${off.writes} -> ${on.writes})`, on.stamps === 1 && on.writes === off.writes + 1, { off, on });
}

/* ── 23. a sale at the Auction House and the market, `xferescrow` off and on (v2.3.5293) ── */
{
  const measure = async (flags, which) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const s = 'cg_ah_s', b = 'cg_ah_b';
    state.store.set('rpg:' + s, { _v: 22, coins: 0, level: 5, inventory: { slime_gel: 3 }, weaponStash: [{ type: 'greatsword', tierMult: 1, name: 'Iron', gid: 'gcg1x.1.a1b2' }] });
    state.store.set('rpg:' + b, { _v: 22, coins: 500, level: 5, inventory: {} });
    await join(room, s); await join(room, b);
    let w0;
    if (which === 'ah') {
      await room._stEnsureIndex();
      const L = (await room._stCreateListing({ playerId: s, kind: 'item', invKey: 'slime_gel', qty: 1, price: 100 })).listing.id;
      w0 = state.writes.length;
      await room._stBuyNow(L, b);
    } else {
      await room._mktEnsureIndex();
      await room._mktPlaceOrder({ type: 'sell', category: 'weapon', subtype: 'greatsword', tierKey: 'iron', price: 100, playerId: s, stashIndex: 0 });
      w0 = state.writes.length;
      await room._mktPlaceOrder({ type: 'buy', category: 'weapon', subtype: 'greatsword', tierKey: 'iron', price: 100, playerId: b });
    }
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, xfer: w.filter((k) => k.startsWith('xfer:')).length, byPrefix: byPrefix(w) };
  };
  for (const which of ['ah', 'mkt']) {
    const off = await measure({ xferescrow: false }, which);   /* v2.3.6000 (card CS): on is the default, off is thrown */
    const on = await measure(null, which);
    const what = which === 'ah' ? 'an Auction House buy-now' : 'a market cross';
    console.log('     23. ' + what + ': off ' + JSON.stringify(off) + ', on ' + JSON.stringify(on));
    check(`23. xferescrow: false: ${what} writes no xfer: row`, off.xfer === 0 && off.writes > 0, off);
    check(`23. xferescrow unset (on, the default since v2.3.6000): ${what} writes ONE row more (${off.writes} -> ${on.writes})`, on.xfer === 1 && on.writes === off.writes + 1, { off, on });
  }
}

/* ── 24. a daily spin's payout and the login spin's, `paidmark` off and on (v2.3.5810, card RV PR 10) ──
   The owner, 2026-11-18, "Yes to all": the daily record is put in the
   credit's own run (the paid mark), and its caller still saves it after --
   ONE row more a daily spin payout.  The login spin's mark moves into the
   credit's run and its later save goes: no row more. */
{
  const measureSpin = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const a = 'cg_spin_a';
    state.store.set('rpg:' + a, { _v: 22, coins: 0, level: 5, inventory: {} });
    const p = await join(room, a);
    const rec = await room._drLoad(a);
    rec.sp.open = 1; rec.sp.pot = 100; rec.sp.run = 'cgrun1';
    const w0 = state.writes.length;
    await send(room, p, { type: 'daily_spin', payload: { act: 'collect' } });
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, daily: w.filter((k) => k.startsWith('daily_rewards:')).length, paid: (room.playerState[a].coins || 0), byPrefix: byPrefix(w) };
  };
  const measureLogin = async (flags) => {
    const { room, state } = await makeRoom();
    room._liveFlags = Object.assign({}, room._liveFlags, flags || {});
    const a = 'cg_lspin_a';
    state.store.set('rpg:' + a, { _v: 22, coins: 0, level: 5, inventory: {} });
    await join(room, a);
    const rec = { day: 20000, open: false, paid: false, pid: a, pot: 60, k: 1 };
    const w0 = state.writes.length;
    await room._loginSpinSettle('cgacct', rec);
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    const w = state.writes.slice(w0);
    return { writes: w.length, paid: (room.playerState[a].coins || 0), byPrefix: byPrefix(w) };
  };
  const offS = await measureSpin({ paidmark: false }), onS = await measureSpin(null);
  const offL = await measureLogin({ paidmark: false }), onL = await measureLogin(null);
  console.log('     24. a daily spin payout: off ' + JSON.stringify(offS) + ', on ' + JSON.stringify(onS) + '; the login spin: off ' + JSON.stringify(offL) + ', on ' + JSON.stringify(onL));
  check(`24. paidmark on (the default): a daily spin payout writes ONE row more, the daily record in the pay's run (${offS.writes} -> ${onS.writes})`, offS.paid === 100 && onS.paid === 100 && onS.writes === offS.writes + 1 && onS.daily === offS.daily + 1, { offS, onS });
  check(`24. ...and the login spin's payout no row more (${offL.writes} -> ${onL.writes})`, offL.paid === 60 && onL.paid === 60 && onL.writes === offL.writes, { offL, onL });
}

/* ── 25. the town's plots (v2.3.7002, card FRM PR 2; farmspots.js) ─────── */
{
  const { room, state } = await makeRoom();
  const { wheelTable } = await import('../src/wheeltables.js');
  const { digOpen, digCells, spotCentre } = await import('../src/farmspots.js');
  const T = wheelTable(room._wheelLongNow());
  let cell = -1;
  for (let c = 0; c < digCells(T.WHEEL_DIG) && cell < 0; c++) if (digOpen(T.WHEEL_DIG, c)) cell = c;
  const pid = 'cg_plot';
  state.store.set('rpg:' + pid, { _v: 22, coins: 50, level: 5, inventory: { farming_shovel: 1, seed_carrot: 2, compost: 2 } });
  const p = await join(room, pid);
  const [x, y] = spotCentre(T, cell);
  Object.assign(room.playerState[pid], { z: 'wheel', x, y });
  let keys = 0;
  const g = state.storage.get;
  state.storage.get = function (k) { if (Array.isArray(k) && k.some((x) => String(x).startsWith('farmhub:'))) keys += k.length; return g.call(this, k); };
  const rows = async (m) => {
    room._farmRate = new Map();
    const w0 = state.writes.length;
    await send(room, p, m);
    for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 2));
    return byPrefix(state.writes.slice(w0));
  };
  const look1 = await rows({ type: 'farm_look', payload: {} });
  const look2 = await rows({ type: 'farm_look', payload: {} });
  const dig = await rows({ type: 'farm_act', payload: { op: 'dig', spots: [cell] } });
  const plant = await rows({ type: 'farm_act', payload: { op: 'plant', spots: [cell], crop: 'carrot' } });
  const water = await rows({ type: 'farm_act', payload: { op: 'water', spots: [cell] } });
  const feed = await rows({ type: 'farm_act', payload: { op: 'feed', spots: [cell] } });
  NOW += 60 * 60000;
  const harvest = await rows({ type: 'farm_act', payload: { op: 'harvest', spots: [cell] } });
  const fill = await rows({ type: 'farm_act', payload: { op: 'fill', spots: [cell] } });
  state.storage.get = g;
  const all = { look1, look2, dig, plant, water, feed, harvest, fill, keys };
  console.log('     25. the town\'s plots: ' + JSON.stringify(all));
  const one = (o) => JSON.stringify(o) === '{"farmhub":1}';
  const two = (o) => JSON.stringify(o) === '{"farmhub":1,"rpg":1}';
  check('25. a look writes nothing, and a room\'s first reads the sixteen sectors once', JSON.stringify(look1) === '{}' && JSON.stringify(look2) === '{}' && keys === 16, all);
  check('25. a dig, a water and a fill write ONE row each (the sector)', one(dig) && one(water) && one(fill), all);
  check('25. a plant, a feed and a harvest write TWO (the sector and rpg:)', two(plant) && two(feed) && two(harvest), all);
}

/* ── 26. a minute of shooting, the bow's arrows (v2.3.7200, card ARW PR 1; arrows.js) ──
   A shot takes an arrow from the bag and writes nothing itself: the count
   rides the regen drain (`_regenDirty`), at most one put a REGEN_SAVE_MS
   while shooting, and the player_state the phone already gets -- never a
   message a shot.  Against `arrows: false` (a shot as before: nothing). */
{
  const shoot = async (flags) => {
    const { room, tickFn, state } = await makeRoom();
    Object.assign(room._liveFlags, flags || {});
    const pid = 'cg_bow';
    state.store.set('rpg:' + pid, { _v: 22, coins: 50, level: 5, inventory: { arrows: 1000 } });
    const p = await join(room, pid);
    const ps = room.playerState[pid];
    ps.rangedWeapon = { type: 'bow', tier: 'common', tierMult: 1, name: 'pine bow' };
    await run(room, tickFn, 15000);   /* the join's own saves settle first */
    const w0 = state.writes.length, s0 = p.ws.sent;
    let since = 0, shots = 0;
    await run(room, tickFn, 60000, async (dt) => {
      since += dt;
      if (since >= 500) { since = 0; shots++; await send(room, p, { type: 'player_projectile', payload: { x: ps.x, y: ps.y, ang: 0, isStaff: false, ts: NOW } }); }
    });
    return { rpg: mine(state, pid, w0).filter((k) => k.startsWith('rpg:')).length, all: byPrefix(mine(state, pid, w0)), msgs: p.ws.sent - s0, shots, left: ps.inventory.arrows };
  };
  const on = await shoot(), off = await shoot({ arrows: false });
  const lim = Math.ceil(60000 / 10000) + 1;
  console.log('     26. a minute of shooting: ' + JSON.stringify({ on, off }));
  check(`26. a minute of shooting (${on.shots} arrows) spends them, and writes your record at most once a REGEN_SAVE_MS (${on.rpg}, at most ${lim})`,
    on.left === 1000 - on.shots && on.rpg <= lim, on);
  check('26. ...and sends you no more messages than shooting free (`arrows: false`): never a message a shot', on.msgs <= off.msgs + 2 && off.left === 1000, { on: on.msgs, off: off.msgs });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all cost-guard checks passed');
process.exit(0);

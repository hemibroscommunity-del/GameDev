/* The bag door -- v2.3.4810 (spec docs/specs/bag-door.md; src/bag.js).
 *
 * A count in a player's bag was changed by hand in 69 places across 28 files,
 * each reading the count its own way (eight ways) and emptying a stack its
 * own way (two rules).  The door puts every change through three functions
 * (bagGive, bagTake, bagSet), each call naming its ROAD, its row in
 * BAG_ROADS.  This suite holds it:
 *
 *   1. THE SUMS: every road, replayed against its own longhand line (at
 *      v2.3.4810, the exact line its place had before the door) for every
 *      count a bag can hold -- whole, fractional, below 0, missing, null,
 *      NaN, a string, Infinity -- under a plain key and under 'constructor'
 *      (an Object.prototype name, where the own-key reads differ), and many
 *      amounts: the same bag after, to the bit, stack gone or not;
 *   2. ONE DOOR: no bag count is written anywhere in server/src but bag.js,
 *      directly or through a name that holds the bag; the whole-bag assigns
 *      that stay (a new bag, the join's load, the death wipe) are listed;
 *      v2.3.5081: each names its classed row of BAG_WHOLE;
 *   3. ONE ROW, ONE PLACE: every call names a road the table has, with that
 *      road's verb, from the file its row names; every road has one caller;
 *   4. A WRONG ROAD moves nothing: each throws, the bag untouched;
 *   5. THE ROOM: a mail item credit lands through the door;
 *   6. STEP 2 (v2.3.4900): one read and one empty rule for every road, behind
 *      `bagonesum`: a whole count never below 0 for every count a bag can
 *      hold, the step-1 line exactly for every honest one, and the room's
 *      switch.  §1-5 run with the switch OFF (the step-1 sums).
 *
 *  (8, 9: the classes and the count, v2.3.5081 and v2.3.5084;)
 *   2b. (v2.3.6446, sitting 59) THE ALLOW LIST: the bag appears outside
 *      bag.js only in a form the scan knows (a count read, a test, a copy, a
 *      name it follows, the door's calls, a pure global, a function of the
 *      same file); handed to a function of another file, returned, put into
 *      an object or a list written out is RED unless a row of HANDED_OUT
 *      (4 at v2.3.6446; it only falls).  Break: `this._topUp(ps.inventory)`
 *      in shop.js -> FAIL 2 (plants-scans.json);
 *  10. EACH ROAD BOOKED WHAT IT MOVED (v2.3.6442, card DG PR 3): every road
 *      of BAG_ROADS and every mail word runs on a blank bag and carried ones,
 *      named or waiting; the record's `_econ.i` and the day's book moved
 *      exactly what the count moved (mint, burn) or nothing (move, escrow).
 *
 * A new way to change the bag: a row in BAG_ROADS, one call that names it,
 * and its longhand line in EXPECT below.
 */
import { readFileSync } from 'node:fs';
import { SRC_DIR, srcFiles } from './src-walk.mjs';
import { BAG_ROADS, BAG_READS, BAG_EMPTY, BAG_WHOLE, bagAfter, bagGive, bagTake, bagSet, bagCount, bagOneSum, wholeCount, setBagOneSum, bagOneSumOn, bagEconOwn, bagEconPending, setBagBook, setBagEcon } from '../src/bag.js';   /* v2.3.6442: + the day's book's hook and the counting's switch (§10) */
import { ECON_V, MAIL_CLASSES, classFaults, CLASSES, ESCROW_PLACES } from '../src/gold.js';
import { GameRoom } from '../src/index.js';
import { flagNameOk } from '../src/liveops.js';
import { playTour, roomGuard } from './testroom.mjs';   /* v2.3.6440: the running room refuses (card DG PR 1) */
import { writesOf, doorWrites, doorCalls, where } from '../../tools/guards/lib/writesOf.mjs';   /* v2.3.6441: the scans read the syntax tree (card DG PR 2) */
setBagOneSum(false);   /* v2.3.4900: §1-5 hold the step-1 sums; §6 turns step 2 on */

let failures = 0, passes = 0;
const show = (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v === undefined ? 'undefined' : typeof v === 'function' ? '[fn]' : v);
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail, show)); }
}
const N_ROADS_4810 = 69;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/* ── 1. THE SUMS ─────────────────────────────────────────────────────────── */
/* Each road's old line, longhand, on the bag `b` under key `k`, amount `n`
   (the amount itself is still worked out at the call, as before).  Helpers
   are the old code's own: trapsIn, _invCount, gems.js num, the `has` test. */
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const invCount = (b, k) => { if (!b || typeof k !== 'string') return 0; if (!has(b, k)) return 0; return Number(b[k]) || 0; };
const trapsIn = (b, k) => Math.max(0, has(b, k) ? Math.floor(Number(b[k]) || 0) : 0);
const num = (v) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x > 0 ? x : 0; };
const whole = (b, k) => Math.floor(Number(b[k]) || 0);
/* the shapes the old lines came in, each written as its place wrote it */
const minusEq = (b, k, n) => { b[k] -= n; if (b[k] <= 0) delete b[k]; };                 // inv[k] -= n; if (inv[k] <= 0) delete inv[k]
const orZeroAdd = (b, k, n) => { b[k] = (b[k] || 0) + n; };                             // inv[k] = (inv[k] || 0) + n
const wholeAdd = (b, k, n) => { b[k] = (Math.floor(Number(b[k]) || 0)) + n; };           // inv[k] = Math.floor(Number(inv[k]) || 0) + n
const haveLe = (have) => (b, k, n) => { b[k] = have(b, k) - n; if (b[k] <= 0) delete b[k]; };   // inv[k] = have - n; if (inv[k] <= 0) delete
const haveGt = (have) => (b, k, n) => { const h = have(b, k); if (h - n > 0) b[k] = h - n; else delete b[k]; };   // if (have - n > 0) inv[k] = have - n; else delete
const ownWhole = (b, k) => (has(b, k) ? Math.floor(Number(b[k]) || 0) : 0);
const ownWholeFloor = (b, k) => (has(b, k) ? Math.max(0, Math.floor(Number(b[k]) || 0)) : 0);

const EXPECT = {
  eat_meal:          minusEq,                                                     // cooking.js: ps.inventory[invKey] -= 1; <= 0 delete
  eat_fish:          minusEq,
  firemaking:        minusEq,
  drink:             minusEq,
  shop_item_trap:    orZeroAdd,                                                   // ps.inventory.basic_trap = (ps.inventory.basic_trap || 0) + 1
  cook_ingredient:   minusEq,                                                     // ps.inventory[k] -= take; ...; <= 0 delete
  cook_recipe:       wholeAdd,
  cook_fish_used:    minusEq,
  cook_fish_cooked:  orZeroAdd,
  cook_burnt:        orZeroAdd,
  armor_forge:       haveLe(whole),                                               // have = Math.floor(Number(..)||0); = have - r.bars; <= 0 delete
  weapon_forge:      minusEq,                                                     // ps.inventory[resourceKey] -= cost; <= 0 delete
  harden_mats:       haveLe(ownWhole),                                            // haveMats = hasOwn ? floor : 0; = haveMats - amount
  hardwood_logs:     haveLe(ownWholeFloor),                                       // held = has ? max(0, floor) : 0; = held - count*logCost
  hardwood_made:     (b, k, n) => { b[k] = (has(b, k) ? Math.floor(Number(b[k]) || 0) : 0) + n; },
  smelt_ore:         haveLe(whole),
  smelt_bar:         wholeAdd,
  salvage_bars:      (b, k, n) => { b[k] = Math.floor(Number(b[k]) || 0) + n; },
  salvage_essence:   (b, k, n) => { b[k] = Math.floor(Number(b[k]) || 0) + n; },
  essence_apply:     (b, k, n) => { b[k] = Math.floor(Number(b[k]) || 0) - n; if (b[k] <= 0) delete b[k]; },
  trap_logs:         haveLe(ownWholeFloor),
  trap_made:         (b, k, n) => { b[k] = trapsIn(b, k) + n; },                  // = trapsIn(ps) + count
  trap_sprung:       (b, k, n) => { b[k] = trapsIn(b, k) - n; if (b[k] <= 0) delete b[k]; },
  trap_legacy_in:    (b, k, n) => { b[k] = trapsIn(b, k) + n; },
  /* v2.3.7200 (card ARW): arrows.js -- the reads the door's row names (born with it, no line before) */
  arrow_logs:        haveLe(ownWholeFloor),                                       // one log: held - 1, <= 0 delete
  arrow_made:        (b, k, n) => { b[k] = ownWholeFloor(b, k) + n; },
  bow_shot:          haveLe(ownWholeFloor),                                       // one arrow: held - 1, <= 0 delete
  arrow_welcome:     (b, k, n) => { b[k] = ownWholeFloor(b, k) + n; },
  gem_take:          haveGt((b, k) => (has(b, k) ? num(b[k]) : 0)),               // gems.js: have = num(bag[k]); if (have - t > 0) .. else delete
  gem_give:          (b, k, n) => { b[k] = (has(b, k) ? num(b[k]) : 0) + n; },
  shard_crack:       haveGt(ownWholeFloor),
  rare_gem_combine:  haveGt(ownWholeFloor),
  harvest:           orZeroAdd,
  harvest_shard:     orZeroAdd,
  fish_catch_plain:  orZeroAdd,
  fish_catch:        orZeroAdd,
  farm_plant:        haveGt(whole),                                               // seeds = floor; seeds -= did.n (loop); if (seeds > 0) .. else delete
  farm_feed:         haveGt(whole),
  farm_harvest:      wholeAdd,
  farm_buy:          wholeAdd,
  farm_order:        haveGt(whole),
  shop_staple:       wholeAdd,
  shop_pile:         wholeAdd,
  chest_key:         minusEq,
  chest_prize:       wholeAdd,
  boss_chest_item:   (b, k, n) => { b[k] = Math.max(0, Math.floor(Number(has(b, k) ? b[k] : 0) || 0)) + n; },
  quest_collect:     haveGt((b, k) => b[k] || 0),                                 // have = inv[k] || 0; if (have - take > 0) .. else delete
  quest_item:        (b, k, n, cap) => { const have = b[k] || 0; b[k] = Math.min(cap, have + n); },
  cape_ticket:       orZeroAdd,
  cape_ticket_spent: minusEq,
  cape_trophy:       wholeAdd,
  loot_death_items:  orZeroAdd,
  loot_skull:        orZeroAdd,
  loot_shard:        orZeroAdd,
  loot_gem:          orZeroAdd,
  ace_items_win:     (b, k, n) => { const held = whole(b, k); b[k] = held + n; },
  ace_items_loss:    (b, k, n) => { const held = whole(b, k); const left = held - n; if (left > 0) b[k] = left; else delete b[k]; },
  gift_trade:        (b, k, n) => { b[k] = invCount(b, k) - n; if (b[k] <= 0) delete b[k]; },
  trade_window:      (b, k, n) => { b[k] = invCount(b, k) - n; if (b[k] <= 0) delete b[k]; },
  item_drop:         haveGt(ownWhole),
  bank_deposit:      haveGt(ownWhole),
  bank_withdraw:     (b, k, n) => { b[k] = ownWhole(b, k) + n; },
  ah_listing:        (b, k, n) => { b[k] = invCount(b, k) - n; if (b[k] <= 0) delete b[k]; },
  mail_item:         (b, k, n) => { b[k] = invCount(b, k) + n; },
  escrow_item:       (b, k, n) => { b[k] = invCount(b, k) - n; if (b[k] <= 0) delete b[k]; },
  escrow_item_stored: (b, k, n) => { b[k] = invCount(b, k) - n; if (b[k] <= 0) delete b[k]; },
  dev_shards:        (b, k, n) => { b[k] = Math.max(0, Math.floor(Number(b[k]) || 0)) + n; },
  fish_dev:          orZeroAdd,
  shop_sell:         haveLe(whole),                                               // v2.3.4900: was a set of `have - sold`, have read before the await; now read after
  /* the set roads: the value as the place wrote it */
  shop_tool:         (b, k, v) => { b[k] = v; },                                  // = 1
  trap_legacy_out:   (b, k) => { delete b[k]; },                                  // delete inv[LEGACY_TRAP] (the door: set 0, gtZero)
  dev_traps:         (b, k, v) => { if (v > 0) b[k] = v; else delete b[k]; },
  dev_logs:          (b, k, v) => { if (v > 0) b[k] = v; else delete b[k]; },
  /* v2.3.5285: the restore's two are new places (playerrestore.js), with
     no line before the door: the set's step-1 form, as the Test panel's */
  restore:           (b, k, v) => { if (v > 0) b[k] = v; else delete b[k]; },
  restore_vault:     (b, k, v) => { if (v > 0) b[k] = v; else delete b[k]; },
};

const MISSING = Symbol('missing');
const COUNTS = [MISSING, 0, -0, 1, 7, 100, 4999, 2 ** 40, 10.5, 0.25, 99.999, -5, -0.5, NaN, undefined, null, Infinity, -Infinity, '3', '2.5', 'abc', ''];
const AMOUNTS = [0, 1, 3, 50, 2500, 0.5, 7.25, -2];
const KEYS = ['wood_pine_log', 'constructor'];
const CAPS = [1, 5, 99999];
const bagWith = (k, c) => { const b = { other_thing: 4 }; if (c !== MISSING) b[k] = c; return b; };
const same = (a, b, k) => own(a, k) === own(b, k) && Object.is(a[k], b[k]) && a.other_thing === b.other_thing && Object.keys(a).length === Object.keys(b).length;

{
  const roads = Object.keys(BAG_ROADS);
  const missing = roads.filter((r) => !own(EXPECT, r));
  const stale = Object.keys(EXPECT).filter((r) => !own(BAG_ROADS, r));
  check('1. every road has its longhand line, and every line a road', missing.length === 0 && stale.length === 0, { missing, stale });
  check('1. every give and take road\'s read is one of BAG_READS',
    roads.every((r) => (BAG_ROADS[r].dir === 'set' ? BAG_ROADS[r].read === null : own(BAG_READS, BAG_ROADS[r].read))));
  check('1. every road\'s empty rule is one of BAG_EMPTY', roads.every((r) => BAG_EMPTY.includes(BAG_ROADS[r].empty)));
  check('1. every row is give, take or set', roads.every((r) => ['give', 'take', 'set'].includes(BAG_ROADS[r].dir)));
  check('1. only a give takes a cap', roads.every((r) => !BAG_ROADS[r].cap || BAG_ROADS[r].dir === 'give'));

  for (const road of roads) {
    if (!own(EXPECT, road)) continue;
    const row = BAG_ROADS[road];
    const off = [];
    const caps = row.cap ? CAPS : [undefined];
    /* a set road is handed the counts themselves as its value */
    const amounts = road === 'trap_legacy_out' ? [0]   /* its one call sets 0: the old key gone */
      : row.dir === 'set' ? COUNTS.filter((c) => c !== MISSING) : AMOUNTS;
    for (const k of KEYS) for (const c of COUNTS) for (const n of amounts) for (const cap of caps) {
      const want = bagWith(k, c);
      EXPECT[road](want, k, n, cap);
      const got = bagWith(k, c);
      const ret = row.dir === 'give' ? bagGive(got, k, n, road, cap) : row.dir === 'take' ? bagTake(got, k, n, road) : bagSet(got, k, n, road);
      if (!same(want, got, k) || !Object.is(ret, got[k])) off.push({ k, c: c === MISSING ? 'missing' : c, n, cap, want: want[k], got: got[k], wantOwn: own(want, k), gotOwn: own(got, k) });
      if (row.dir !== 'set') {
        /* the pure sum, before the empty rule */
        const pure = bagAfter(bagWith(k, c), k, n, road, cap);
        const r0 = BAG_READS[row.read](bagWith(k, c), k);
        const raw = row.dir === 'take' ? r0 - n : row.cap ? Math.min(cap, r0 + n) : r0 + n;
        if (!Object.is(pure, raw)) off.push({ pure: true, k, c, n, pureGot: pure, raw });
      }
    }
    check('1. ' + road + ' (' + row.dir + ', ' + (row.read || '-') + ', ' + row.empty + '): the door is its old line, for every count', off.length === 0, off.slice(0, 4));
  }
}

/* ── 2. ONE DOOR ─────────────────────────────────────────────────────────── */
/* Comments out, line numbers kept (gold-door.test's strip). */
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
const dir = SRC_DIR;
const files = srcFiles();   /* v2.3.5060: in depth, a folder's files too (src-walk.mjs) */
const code = Object.create(null);
for (const f of files) code[f] = strip(readFileSync(new URL(f, dir), 'utf8'));
const lineOf = (s, i) => s.slice(0, i).split('\n').length;
const lineAt = (s, i) => { const a = s.lastIndexOf('\n', i) + 1; const e = s.indexOf('\n', i); return s.slice(a, e < 0 ? s.length : e); };

/* The whole-bag assigns that stay in step 1, and why.  They make the bag;
   they do not change a count in it. */
/* v2.3.5081: each names its row of bag.js BAG_WHOLE, which classes what it
   does to what the bag holds (SHAPES part 3, edge 4); the death's two wipes,
   one line before, are two entries now: they are two classes */
/* v2.3.6441 (card DG PR 2): keyed by file, function and how many writes,
   read off the syntax tree; the old '*' row (a new, empty bag anywhere)
   names its files now (plants4 BAG-5: `ps.inventory = {}` in a quest's
   turn-in was "a new bag"). */
const W = (file, fn, n, row, why) => ({ file, fn, field: 'inventory', n, row, why });
const NEW_BAG = 'a new, empty bag for a player who has none (the callers\' own guard, as before)';
const WHOLE_BAG = [
  W('bank.js', '_handleBankMove', 1, 'new_bag', NEW_BAG),
  W('cooking.js', '_handleEatRequest', 2, 'new_bag', NEW_BAG),
  W('cooking.js', '_handleFiremakingRequest', 1, 'new_bag', NEW_BAG),
  W('cooking.js', '_handleDrinkRequest', 1, 'new_bag', NEW_BAG),
  W('cooking.js', '_handleCookRecipe', 1, 'new_bag', NEW_BAG),
  W('cooking.js', '_applyShopItem', 1, 'new_bag', NEW_BAG),
  W('cooking.js', '_handleCookRequest', 1, 'new_bag', NEW_BAG),
  W('devtools.js', '_devKit', 1, 'new_bag', NEW_BAG),
  W('devtools.js', '_devTrapping', 1, 'new_bag', NEW_BAG),
  W('dungeonreward.js', '_dungeonReward', 1, 'new_bag', NEW_BAG),
  W('eventcapes.js', '_claimCapeTicket', 1, 'new_bag', NEW_BAG),
  W('eventcapes.js', '_handleCapeRedeem', 1, 'new_bag', NEW_BAG),
  W('farm.js', '_farmPs', 1, 'new_bag', NEW_BAG),
  W('fishlog.js', '_fishCatch', 1, 'new_bag', NEW_BAG),
  W('fishlog.js', '_fishDev', 1, 'new_bag', NEW_BAG),
  W('gathering.js', '_handleNodeStrike', 1, 'new_bag', NEW_BAG),
  W('gear.js', '_handleForgeWeapon', 1, 'new_bag', NEW_BAG),
  W('gems.js', 'bagOf', 1, 'new_bag', NEW_BAG),
  W('hardenedwood.js', '_handleMakeHardenedWood', 1, 'new_bag', NEW_BAG),
  W('hardening.js', '_handleHardenWeapon', 1, 'new_bag', NEW_BAG),
  W('inbox.js', '_applyCreditToPs', 1, 'new_bag', NEW_BAG),
  W('index.js', '_handleLootPickup', 4, 'new_bag', NEW_BAG),
  W('quests.js', '_grantQuestItem', 1, 'new_bag', NEW_BAG),
  W('salvage.js', '_salvageWho', 1, 'new_bag', NEW_BAG),
  W('shop.js', '_shopSell', 1, 'new_bag', NEW_BAG),
  W('shop.js', '_shopBuy', 3, 'new_bag', NEW_BAG),
  W('trapping.js', '_handleMakeTraps', 1, 'new_bag', NEW_BAG),
  W('join.js', '_handleJoin', 2, ['join_load', 'join_first'], 'the join loads the stored character\'s bag, or a first connect\'s, capped (trapping.js _trapJoinCap)'),
  W('index.js', '_handlePlayerDeath', 1, 'death_wipe', 'the death wipe: the bag made what the dead keep (the tools; nothing in No man\'s land), the rest to the pile'),
  W('index.js', '_tickPlayerRespawn', 1, 'respawn_wipe', 'the respawn wipe: the same, again, five seconds on'),
];
const raw = Object.create(null);
for (const f of files) raw[f] = readFileSync(new URL(f, dir), 'utf8');
{
  /* a write of a count (through any alias: `const inv = ps.inventory`,
     `const { inventory } = ps`, `bagOf(ps)`, a helper handed the bag) or of
     the whole bag; only the whole-bag puts listed above are not the door's */
  /* v2.3.6446 (sitting 59: a stash handed to a function of ANOTHER file
     stayed green; the bag the same).  THE ALLOW LIST (writesOf
     opts.handout): the bag appears outside bag.js only in a form the scan
     knows -- a read of a count (a count is a number: it goes anywhere), a
     test, a copy (`{ ...inv }`, `Object.keys`), a name it follows, an
     argument of the door's own functions, of a pure global or of a function
     of the same file; the bag itself handed to a function of another file,
     returned, or put into an object written out is a write the scan cannot
     follow, RED unless a row of HANDED_OUT (it only falls). */
  const BAG_DOORS = ['bagEconOwn', 'bagEconPending', 'wholeCount', 'bagCount', 'bagOneSum', 'bagAfter', 'bagGive', 'bagTake', 'bagSet'];
  const O = (file, fn, n, why) => ({ file, fn, field: 'inventory', out: true, n, why });
  const HANDED_OUT = [
    O('gems.js', 'bagOf', 1, 'the gems\' maker of the bag: it hands the bag back, and the scan follows every call of it (makers: bagOf)'),
    O('index.js', '_wipeInventoryOnDeath', 1, 'the death wipe asks which gathering tools the bag holds (gathering.js _keepGatherTools reads, and hands back a new bag)'),
    O('persistence.js', '_saveRpg', 1, 'the save: the bag put into the stored record'),
    O('persistence.js', '_sendPlayerState', 1, 'the echo: the bag put into the player\'s message'),
  ];
  const r = doorWrites(raw, { skip: ['bag.js'], containers: ['inventory'], makers: { bagOf: 'inventory' }, handout: { doors: BAG_DOORS, objects: [] }, listed: [...WHOLE_BAG, ...HANDED_OUT] });
  const counts = r.found.filter((w) => w.inside);
  const whole = r.found.filter((w) => !w.inside);
  check('2. no bag count is written in server/src but through the bag door (bag.js), however it is spelled', counts.length === 0, counts.map(where));
  check('2. ...and the whole bag is put only where WHOLE_BAG lists', whole.length === 0, whole.map(where));
  check('2. every WHOLE_BAG entry still holds its count of writes (a stale one is deleted, a second spelling is one too many)', r.stale.length === 0, r.stale);
  /* the scan sees what it must: an alias write, a dot write, a delete */
  const probe = (src) => writesOf('function f(ps, inv0, k) {\n const inv = ps.inventory;\n' + src + '\n}', { containers: ['inventory'] }).length > 0;
  check('2. the scan catches `inv[k] = 1`, `ps.inventory.x += 1`, `delete ps.inventory[k]`, `inv[k]--`, `inv[k] ||= 1`, `Object.assign(inv, {})`',
    probe('inv[k] = 1') && probe('ps.inventory.x += 1') && probe('delete ps.inventory[k]') && probe('inv[k]--') && probe('inv[k] ||= 1') && probe('Object.assign(inv, { a: 1 })')
    && !probe('const a = inv[k] === 1') && !probe('if (ps.inventory[k] <= 0) x()'));
  /* v2.3.6446 (sitting 59): THE ALLOW LIST, planted */
  const outs = (src) => writesOf('function f(ps, inv0, k) {\n const inv = ps.inventory;\n' + src + '\n}', { containers: ['inventory'], handout: { doors: BAG_DOORS, objects: [] } }).filter((w) => w.out).length;
  check('2. ALLOW LIST: the bag handed to a function of another file, returned, put into an object or a list written out, a callback, is red',
    outs('fillUp(ps.inventory)') && outs('this._topUp(inv, k)') && outs('return inv') && outs('send({ bag: ps.inventory })') && outs('keep([inv])') && outs('ship(...[inv])'));
  check('2. ...and the allowed forms are not: a count anywhere, a copy, a test, the door\'s calls, a pure global',
    !outs('log(inv[k], ps.inventory.wood)') && !outs('send({ bag: { ...ps.inventory } })') && !outs('if (!inv || typeof inv !== \'object\') return') && !outs('bagGive(inv, k, 1, \'loot\')')
    && !outs('const n = Object.keys(inv).length + JSON.stringify(ps.inventory).length') && !outs('for (const key in inv) use(inv[key])') && !outs('Object.values(inv).forEach(bump)'));
}

/* ── 3. ONE ROW, ONE PLACE ───────────────────────────────────────────────── */
/* Every bagGive / bagTake / bagSet call, by any receiver (v2.3.6441: read
   off the syntax tree); the road is the 4th argument, the cap the 5th. */
{
  const VERB_OF = { bagGive: 'give', bagTake: 'take', bagSet: 'set' };
  const { calls, odd } = doorCalls(raw, { skip: ['bag.js'], names: Object.keys(VERB_OF), road: (args) => args[3] || null });
  check('3. the bag door is called plainly, by name (no bind, .call, apply or a name made of it)', odd.length === 0, odd.map((o) => where(o) + ' (' + o.how + ')'));
  const byRoad = Object.create(null);
  const bad = [];
  for (const c of calls) {
    const where1 = c.file + ':' + c.line;
    if (!c.road || !/^[A-Za-z0-9_]+$/.test(c.road)) { bad.push(where1 + ' names no road as a plain string (4th argument)'); continue; }
    if (!own(BAG_ROADS, c.road)) { bad.push(where1 + ' names "' + c.road + '", which BAG_ROADS has not got'); continue; }
    const row = BAG_ROADS[c.road];
    if (row.dir !== VERB_OF[c.name]) bad.push(where1 + ' ' + c.road + ' is a ' + row.dir + ', called as a ' + VERB_OF[c.name]);
    if (row.at.split(' ')[0] !== c.file) bad.push(where1 + ' ' + c.road + '\'s row says it is in ' + row.at.split(' ')[0]);
    if (row.cap !== (c.args.length === 5)) bad.push(where1 + ' ' + c.road + (row.cap ? ' needs its cap (5th argument)' : ' passes a cap its row has not got'));
    (byRoad[c.road] = byRoad[c.road] || []).push(where1);
  }
  check('3. every call names a road the table has, with its verb, from its row\'s file', bad.length === 0, bad);
  const none = Object.keys(BAG_ROADS).filter((r) => !byRoad[r]);
  const twice = Object.keys(byRoad).filter((r) => byRoad[r].length > 1).map((r) => r + ': ' + byRoad[r].join(', '));
  check('3. every road has a caller (a row nobody calls is deleted with its feature)', none.length === 0, none);
  check('3. no road has two callers, by any receiver (a second place is a second row)', twice.length === 0, twice);
  check('3. at v2.3.4810: one road for each of the places that wrote a bag count by hand before the door',
    Object.keys(BAG_ROADS).length >= N_ROADS_4810, Object.keys(BAG_ROADS).length);
}

/* ── 4. A WRONG ROAD MOVES NOTHING ───────────────────────────────────────── */
{
  const fns = { bagGive, bagTake, bagSet };
  const tries = [
    ['bagGive', 'no_such_road'], ['bagTake', 'no_such_road'], ['bagSet', 'no_such_road'],
    ['bagGive', 'constructor'], ['bagTake', '__proto__'], ['bagSet', 'toString'],
    ['bagGive', 'eat_meal'],       /* a take, called as a give */
    ['bagTake', 'harvest'],        /* a give, called as a take */
    ['bagSet', 'loot_gem'],        /* a give, called as a set */
    ['bagGive', 'shop_tool'],      /* a set, called as a give */
    ['bagTake', undefined], ['bagGive', null], ['bagSet', 7],
  ];
  for (const [m, road] of tries) {
    const bag = { wood_pine_log: 5 };
    let threw = false;
    try { fns[m](bag, 'wood_pine_log', 4, road); } catch (e) { threw = /bag door/.test(String(e && e.message)); }
    check('4. ' + m + '(' + String(road) + ') throws and leaves the bag as it was', threw && bag.wood_pine_log === 5 && Object.keys(bag).length === 1, { threw, bag });
  }
  let threw = false;
  try { bagAfter({}, 'k', 1, 'shop_tool'); } catch (e) { threw = true; }
  check('4. bagAfter has no answer for a set road', threw);
}

/* ── 5. THE ROOM ─────────────────────────────────────────────────────────── */
{
  const mockState = () => ({
    storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
    getWebSockets: () => [], acceptWebSocket: () => {},
  });
  const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
  const room = new GameRoom(mockState(), mockEnv);
  const ps = { coins: 0, inventory: { wood_pine_log: 3 } };
  room._applyCreditToPs(ps, { kind: 'item', payload: { invKey: 'wood_pine_log', count: 2.7 } }, 'p1');
  check('5. a mail item credit lands through the door (floored, as before)', ps.inventory.wood_pine_log === 5, ps.inventory);
  room._applyCreditToPs(ps, { kind: 'item', payload: { invKey: 'constructor', count: 1 } }, 'p1');
  check('5. ...and never onto an Object.prototype name', !own(ps.inventory, 'constructor'), ps.inventory);
}

/* ── 6. STEP 2: ONE READ, ONE EMPTY RULE (v2.3.4900) ─────────────────────── */
setBagOneSum(true);
{
  check('6. the switch is a name the flags route stores, and on here', flagNameOk('bagonesum') && bagOneSumOn());
  const roads = Object.keys(BAG_ROADS);
  /* every road: a whole count never below 0, or no stack at all */
  for (const road of roads) {
    const row = BAG_ROADS[road];
    const caps = row.cap ? CAPS : [undefined];
    const amounts = row.dir === 'set' ? COUNTS.filter((c) => c !== MISSING) : AMOUNTS;
    const off = [];
    for (const k of KEYS) for (const c of COUNTS) for (const n of amounts) for (const cap of caps) {
      const b = bagWith(k, c);
      const ret = row.dir === 'give' ? bagGive(b, k, n, road, cap) : row.dir === 'take' ? bagTake(b, k, n, road) : bagSet(b, k, n, road);
      const want = row.dir === 'set' ? wholeCount(n) : bagOneSum(bagWith(k, c), k, n, row.dir === 'take', cap);
      const left = own(b, k) ? b[k] : 0;
      const okShape = own(b, k) ? Number.isInteger(b[k]) && b[k] > 0 : true;
      if (!okShape || left !== want || !Object.is(ret, b[k]) || b.other_thing !== 4) off.push({ k, c: c === MISSING ? 'missing' : c, n, cap, want, got: b[k] });
    }
    check('6. ' + road + ': the one read and the one empty rule, for every count', off.length === 0, off.slice(0, 4));
  }
  /* ...and for an HONEST bag and amount it is the step-1 line exactly (a 0
     stack and no stack are the same: step 2 leaves no 0 behind) */
  const HONEST_COUNTS = [MISSING, 1, 7, 100, 4999];
  const HONEST_AMOUNTS = [0, 1, 3, 50, 2500];
  const countOf = (b, k) => (own(b, k) ? b[k] : 0);
  for (const road of roads) {
    const row = BAG_ROADS[road];
    if (road === 'trap_legacy_out') continue;   /* its one call sets 0 */
    const caps = row.cap ? CAPS : [undefined];
    const amounts = row.dir === 'set' ? [0, 1, 7, 999] : HONEST_AMOUNTS;
    const off = [];
    for (const c of HONEST_COUNTS) for (const n of amounts) for (const cap of caps) {
      const have = c === MISSING ? 0 : c;
      if (row.dir === 'take' && (n > have || c === MISSING)) continue;   /* every take's caller checks the stack holds it (a take of 0 from no stack is step 1's NaN, healed) */
      if (row.cap && have > cap) continue;            /* the quest grant fills up to its cap, never past it */
      const k = 'wood_pine_log';
      setBagOneSum(false); const want = bagWith(k, c); EXPECT[road](want, k, n, cap); setBagOneSum(true);
      const got = bagWith(k, c);
      if (row.dir === 'give') bagGive(got, k, n, road, cap); else if (row.dir === 'take') bagTake(got, k, n, road); else bagSet(got, k, n, road);
      if (countOf(want, k) !== countOf(got, k) || (own(got, k) && got[k] <= 0)) off.push({ c: c === MISSING ? 'missing' : c, n, cap, want: want[k], got: got[k] });
    }
    check('6. ' + road + ': for an honest bag and amount, the same count as step 1', off.length === 0, off.slice(0, 4));
  }
  check('6. bagCount is the one read: own key, whole, never below 0', bagCount({ a: 3.9 }, 'a') === 3 && bagCount({ a: '4' }, 'a') === 4 && bagCount({ a: -2 }, 'a') === 0
    && bagCount({ a: NaN }, 'a') === 0 && bagCount({ a: Infinity }, 'a') === 0 && bagCount({}, 'constructor') === 0 && bagCount(null, 'a') === 0);
  check('6. what it heals: a string stack, a fraction, NaN, a prototype name', (() => {
    const a = { x: '3' }; bagGive(a, 'x', 2, 'harvest');                 /* step 1: '32' */
    const b = { x: 2.5 }; bagTake(b, 'x', 1, 'eat_meal');                /* step 1: 1.5 */
    const c = { x: NaN }; bagGive(c, 'x', 2, 'loot_gem');                /* step 1: 2 (orZero) -- the same */
    const d = {}; bagGive(d, 'constructor', 1, 'harvest');               /* step 1: 'function Object()...1' */
    const e = { x: 5 }; bagTake(e, 'x', 9, 'chest_key');                 /* step 1: -4, deleted; the same */
    return a.x === 5 && b.x === 1 && c.x === 2 && d.constructor === 1 && !own(e, 'x');
  })());
  /* the room hands the switch down whenever its flags load or change */
  const mockState = () => ({
    storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
    getWebSockets: () => [], acceptWebSocket: () => {},
  });
  const room = new GameRoom(mockState(), { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } });
  room._liveFlags = { bagonesum: false }; room._syncBagCaps();
  const step1 = bagOneSumOn();
  const q = { x: 2.5 }; bagTake(q, 'x', 1, 'eat_meal');
  room._liveFlags = {}; room._syncBagCaps();
  const step2 = bagOneSumOn();
  const r = { x: 2.5 }; bagTake(r, 'x', 1, 'eat_meal');
  room._liveFlags = { bagonesum: true }; room._syncBagCaps();
  check('6. the room: `bagonesum: false` puts step 1 back, anything else is step 2', !step1 && q.x === 1.5 && step2 && r.x === 1 && bagOneSumOn(), { step1, step2, q, r });
}

/* ── 7. THE SALE READS THE BAG AFTER ITS AWAIT (v2.3.4900) ───────────────── */
{
  const src = code['shop.js'];
  const i = src.indexOf('async _shopSell(');
  const body = src.slice(i, src.indexOf('async _shopBuy(', i));
  const aw = body.indexOf('await this._shopStock()');
  const chk = body.indexOf('bagCount(ps.inventory, key) < sold');
  const take = body.indexOf("bagTake(ps.inventory, key, sold, 'shop_sell')");
  const pay = body.indexOf("_goldGive(ps, paid, 'shop_sell')");
  check('7. _shopSell asks the bag again after the stock\'s await, then takes, then pays', aw > 0 && chk > aw && take > chk && pay > take, { aw, chk, take, pay });
  const room = new GameRoom({
    storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
    getWebSockets: () => [], acceptWebSocket: () => {},
  }, { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } });
  /* drive it: a stack that shrinks during the await is refused, no coin moves */
  room._shopBaseValue = () => 10; room._shopBuyRaw = () => 5; room._saveRpg = () => {}; room._shopSaveStock = async () => {};
  const ps = { coins: 0, inventory: { wood_pine_log: 4 } };
  room._shopStock = async () => { ps.inventory.wood_pine_log = 1; return Object.create(null); };
  const res = await room._shopSell(ps, 'wood_pine_log', 4, null);
  check('7. a stack that shrank across the await: refused, nothing paid', res && res.ok === false && ps.coins === 0 && ps.inventory.wood_pine_log === 1, { res, ps });
  room._shopStock = async () => Object.create(null);
  const ps2 = { coins: 0, inventory: { wood_pine_log: 4 } };
  const res2 = await room._shopSell(ps2, 'wood_pine_log', 3, null);
  check('7. an honest sale: sold, paid, the rest left', res2 && res2.ok && ps2.inventory.wood_pine_log === 1 && ps2.coins > 0, { res2, ps2 });
}

/* ── 8. THE CLASSES (v2.3.5081, grand plan step 4.4, card E PR 2) ────────── */
/* Every road is a mint, a burn, a move or an escrow, for the count of its
   key (gold.js CLASSES and classFaults: gold-door.test §8 proves the
   checker fails a planted fault).  A cook is two roads of two classes. */
{
  const bf = classFaults(BAG_ROADS, BAG_ROADS);
  check('8. every BAG_ROADS row has a class, a move or an escrow its other side', bf.length === 0, bf);
  const counts = {};
  for (const r of Object.values(BAG_ROADS)) counts[r.class] = (counts[r.class] || 0) + 1;
  /* v2.3.5285: + the restore's two (restore, restore_vault: mints judged by their difference).
     v2.3.7200 (card ARW): + the arrows' two mints (arrow_made, arrow_welcome) and two burns (arrow_logs, bow_shot) */
  check('8. at v2.3.7200: 36 mints, 27 burns, 10 escrows, 2 moves (a change of class is a change here)', counts.mint === 36 && counts.burn === 27 && counts.escrow === 10 && counts.move === 2, counts);
  const moves = Object.entries(BAG_ROADS).filter(([, r]) => r.class === 'move');
  check('8. every goods move lands by mail_item, the mail paid on (an escrow of inbox:)',
    moves.every(([, r]) => r.other === 'mail_item') && BAG_ROADS.mail_item.class === 'escrow' && BAG_ROADS.mail_item.other === 'inbox:', moves.map(([n, r]) => n + '>' + r.other));
  check('8. ...and each is the other side of a credit word (trade, trade2)',
    moves.every(([n]) => Object.values(MAIL_CLASSES).some((m) => m.class === 'move' && m.other === n)));
  check('8. a cook is two roads of two classes: the raw fish burned, the cooked minted', BAG_ROADS.cook_fish_used.class === 'burn' && BAG_ROADS.cook_fish_cooked.class === 'mint');
  check('8. Diego\'s pile holds what he buys: selling to him and buying from it are its escrow', BAG_ROADS.shop_sell.other === 'shop_stock' && BAG_ROADS.shop_pile.other === 'shop_stock' && BAG_ROADS.shop_staple.class === 'mint');
  check('8. a player\'s pile on the ground: a drop goes in, a pickup comes out', BAG_ROADS.item_drop.other === 'death_pile:' && BAG_ROADS.loot_death_items.other === 'death_pile:' && BAG_ROADS.loot_gem.class === 'mint');
}
{
  /* edge 4: the whole-bag assigns -- not roads, but classed */
  const rows = Object.keys(BAG_WHOLE);
  /* v2.3.6441: a row's places are named by file and function now, so the new
     bag's row is named by each of its files */
  const named = WHOLE_BAG.flatMap((w) => [].concat(w.row));
  check('8. every WHOLE_BAG entry names a row of BAG_WHOLE, and every row is named', named.every((r) => rows.includes(r)) && rows.every((r) => named.includes(r)), { rows, named });
  const bad = Object.entries(BAG_WHOLE).filter(([, w]) => w.class !== null && classFaults({ x: w }, BAG_ROADS).length).map(([n]) => n);
  check('8. ...each is null (holds nothing new) or classed as a road is', bad.length === 0 && Object.values(BAG_WHOLE).every((w) => w.class === null || CLASSES.includes(w.class)), bad);
  check('8. ...the death\'s wipe moves the bag to the pile on the ground (death_pile:)', BAG_WHOLE.death_wipe.class === 'escrow' && BAG_WHOLE.death_wipe.other === 'death_pile:' && ESCROW_PLACES.includes('death_pile:'));
  check('8. ...a new bag and the join\'s load hold nothing the world did not', BAG_WHOLE.new_bag.class === null && BAG_WHOLE.join_load.class === null);
}

/* ── 9. THE COUNT (v2.3.5084, card E PR 5) ─────────────────────────────── */
/* The door books each key's mint and burn into the record's `_econ.i`: a bag
   no save has named waits beside the bag, and its save folds it in.
   BREAK PROOF: `econBag(bag, k, row.class, d)` removed from bagGive -> FAIL 9. */
{
  setBagOneSum(true);
  const pair = (rec, k) => (rec._econ && rec._econ.i[k] ? [rec._econ.i[k].m, rec._econ.i[k].b] : null);
  const bag = { ore_copper: 2 };
  bagGive(bag, 'ore_copper', 3, 'harvest');
  const w = bagEconPending(bag);
  check('9. a bag no save has named keeps its count beside it (3 minted, waiting)', w.ore_copper && w.ore_copper.m === 3 && w.ore_copper.b === 0, w);
  const rec = { inventory: bag };
  bagEconOwn(bag, rec);
  check('9. its save names the record: the waiting count is folded into rec._econ, none left waiting', JSON.stringify(pair(rec, 'ore_copper')) === '[3,0]' && Object.keys(bagEconPending(bag)).length === 0, rec._econ);
  bagTake(bag, 'ore_copper', 4, 'smelt_ore');
  bagGive(bag, 'bar_copper', 4, 'smelt_bar');
  check('9. from then on, straight into the record: 4 ore burned, 4 bars minted', JSON.stringify(pair(rec, 'ore_copper')) === '[3,4]' && JSON.stringify(pair(rec, 'bar_copper')) === '[4,0]', rec._econ.i);
  bagTake(bag, 'bar_copper', 2, 'bank_deposit');
  bagTake(bag, 'bar_copper', 1, 'trade_window');
  bagGive(bag, 'bar_copper', 1, 'bank_withdraw');
  check('9. an escrow or a move books nothing', JSON.stringify(pair(rec, 'bar_copper')) === '[4,0]' && bag.bar_copper === 2);
  bagTake(bag, 'ore_copper', 50, 'eat_meal');
  check('9. a burn books what really left (1, never below 0)', JSON.stringify(pair(rec, 'ore_copper')) === '[3,5]' && !('ore_copper' in bag), rec._econ.i.ore_copper);
  bagSet(bag, 'trap_old', 0, 'trap_legacy_out');
  bag.trap_old2 = 3; bagSet(bag, 'trap_old2', 0, 'trap_legacy_out');
  bagSet(bag, 'tool_axe', 1, 'shop_tool');
  check('9. sets book their difference: the old traps burned (3), the tool bought back minted (1)', JSON.stringify(pair(rec, 'trap_old2')) === '[0,3]' && JSON.stringify(pair(rec, 'tool_axe')) === '[1,0]' && !pair(rec, 'trap_old'), rec._econ.i);
  bagGive(bag, 'fish_minnow', 5, 'mail_item', undefined, { opId: 'season:bp:1:2:3', payload: { invKey: 'fish_minnow', count: 5 } });
  bagGive(bag, 'fish_minnow', 2, 'mail_item', undefined, { opId: 'trade2:s:p:fish_minnow', payload: {} });
  bagGive(bag, 'fish_minnow', 1, 'mail_item', undefined, { opId: 'store:l1:goods', payload: {} });
  check('9. a payout by the mail books its own class: a season\'s 5 minted, a trade (move) and a sale\'s goods (escrow) nothing', JSON.stringify(pair(rec, 'fish_minnow')) === '[5,0]' && bag.fish_minnow === 8, rec._econ.i.fish_minnow);
  const bad = { };
  bagGive(bad, '__proto__', 1, 'harvest');
  check('9. a prototype name is never counted', Object.keys(bagEconPending(bad)).length === 0);
  /* v2.3.6440: ECON_V + 1, whatever the shape's number is (card WHO's bump, the orchestrator's ask) */
  const nv = { inventory: { a: 1 }, _econ: { v: ECON_V + 1, x: 1 } };
  bagEconOwn(nv.inventory, nv);
  bagGive(nv.inventory, 'a', 1, 'harvest');
  check('9. a NEWER _econ is left whole', JSON.stringify(nv._econ) === JSON.stringify({ v: ECON_V + 1, x: 1 }));
  /* a record whose bag was replaced (a death's wipe): the old bag no longer
     counts into it, the new one waits for its save */
  const r2 = { inventory: { log_pine: 1 } };
  const old = r2.inventory;
  bagEconOwn(old, r2);
  r2.inventory = { log_pine: 0 };
  bagGive(r2.inventory, 'log_pine', 2, 'harvest');
  check('9. a replaced bag: its record is learned again at the next save (the count waits beside it)', !pair(r2, 'log_pine') && bagEconPending(r2.inventory).log_pine.m === 2);
  bagEconOwn(r2.inventory, r2);
  check('9. ...and is folded in there', JSON.stringify(pair(r2, 'log_pine')) === '[2,0]');
}

/* ── 10. EACH ROAD BOOKED WHAT IT MOVED (v2.3.6442, card DG PR 3) ──────────
   §9 holds a few roads by hand; a road no case names could book one less
   than it gives and stay green (the gold door's shape-books.md plant 1, the
   same here).  So EVERY road in BAG_ROADS runs, by its own verb, on a blank
   bag and on bags carrying a count (a fraction too), for several amounts,
   with step 2's sum on and off, in a bag its record has named and in one
   whose count waits for its save (then folded in, whole): the record's `_econ.i[key]` (or what
   waits) and the day's book (the room's hook, setBagBook) moved exactly
   what the bag's count moved -- a mint its rise, a burn its fall, a set its
   signed difference by its class -- and a move or an escrow nothing.  The
   mail road books its CREDIT's class, for every word of MAIL_CLASSES.  With
   `econ: false` every road moves the same bag and books nothing.
   BREAK PROOF: `econBag(bag, k, row.class, road === 'cook_recipe' ? d - 1 :
   d)` in bagGive -> FAIL 10. */
{
  const K = 'ore_copper';
  const day = Object.create(null);
  setBagBook((cls, k, amt) => { const p = day[k] || (day[k] = { mint: 0, burn: 0 }); p[cls] += amt; });
  const STARTS = [() => ({}), () => ({ [K]: 9 }), () => ({ [K]: 2.5, log_pine: 1 })];
  const AMOUNTS = [1, 4, 500];
  const call = (road, bag, n, credit) => {
    const row = BAG_ROADS[road];
    if (row.dir === 'give') return bagGive(bag, K, n, road, row.cap ? 12 : undefined, credit);
    if (row.dir === 'take') return bagTake(bag, K, n, road);
    return bagSet(bag, K, bagCount(bag, K) + (n % 2 ? -n : n), road);   /* a set both ways: up and down */
  };
  const pairOf = (into) => (into && into[K] ? { m: into[K].m, b: into[K].b } : { m: 0, b: 0 });
  const bad = [];
  let runs = 0;
  const moved = new Set();
  const run1 = (road, mk, n, oneSum, named, credit, want) => {
    setBagOneSum(oneSum);
    for (const k of Object.keys(day)) delete day[k];
    const bag = mk();
    const rec = { inventory: bag };
    if (named === 'carried') rec._econ = { v: ECON_V, g: { m: 0, b: 0 }, i: Object.assign(Object.create(null), { [K]: { m: 5, b: 1 } }) };
    if (named) bagEconOwn(bag, rec);
    const read = () => (named ? pairOf(rec._econ && rec._econ.i) : pairOf(bagEconPending(bag)));
    const before = bagCount(bag, K), e0 = read();
    call(road, bag, n, credit);
    const d = bagCount(bag, K) - before, e1 = read();
    const got = { m: e1.m - e0.m, b: e1.b - e0.b };
    const bk = day[K] || { mint: 0, burn: 0 };
    const exp = want ? want(d) : { m: 0, b: 0 };
    runs++; if (d !== 0) moved.add(road);
    if (got.m !== exp.m || got.b !== exp.b || bk.mint !== exp.m || bk.burn !== exp.b) {
      bad.push({ road, start: JSON.stringify(mk()), n, oneSum, named, opId: credit && credit.opId, count: d, rec: got, day: bk, want: exp });
    }
    if (!named) {   /* what waited is folded into the record at its save, whole */
      const r2 = { inventory: bag };
      bagEconOwn(bag, r2);
      const f = pairOf(r2._econ && r2._econ.i);
      if (f.m !== e1.m || f.b !== e1.b || Object.keys(bagEconPending(bag)).length) bad.push({ road, n, oneSum, fold: f, waited: e1 });
    }
  };
  const byClass = (road) => {
    const row = BAG_ROADS[road];
    if (row.class === 'mint') return (d) => ({ m: d, b: 0 });
    if (row.class === 'burn') return (d) => ({ m: 0, b: -d });
    return null;   /* a move, an escrow: the world's total did not change */
  };
  for (const road of Object.keys(BAG_ROADS)) {
    for (const mk of STARTS) for (const n of AMOUNTS) for (const oneSum of [true, false]) for (const named of ['blank', 'carried', null]) {
      run1(road, mk, n, oneSum, named, undefined, byClass(road));
    }
  }
  /* the mail: what landed books its credit's class (gold.js MAIL_CLASSES) on top of the road's own */
  for (const [word, row] of Object.entries(MAIL_CLASSES)) {
    for (const mk of STARTS) for (const n of AMOUNTS) {
      const house = Math.floor(n / 3);
      const want = (d) => ({ m: row.class === 'mint' ? d : (row.house ? Math.min(d, house) : 0), b: 0 });
      run1('mail_item', mk, n, true, 'blank', { opId: word + ':dg6442:x', payload: { invKey: K, count: n, house } }, want);
    }
  }
  setBagOneSum(true);
  check(`10. every road (${Object.keys(BAG_ROADS).length}) and every mail word (${Object.keys(MAIL_CLASSES).length}) booked exactly what its count moved: a mint its rise, a burn its fall, a move or an escrow nothing (record, what waits, the day's book; ${runs} runs)`,
    bad.length === 0 && runs >= Object.keys(BAG_ROADS).length * 54, bad.slice(0, 6));
  const still = Object.keys(BAG_ROADS).filter((r) => !moved.has(r));
  check('10. ...and every road moved its count in some run (a road that moved nothing proves nothing)', still.length === 0, still);
  /* `econ: false`: the same bag, nothing booked */
  const off = [];
  for (const road of Object.keys(BAG_ROADS)) {
    for (const k of Object.keys(day)) delete day[k];
    setBagEcon(true);
    const a = { [K]: 9 }; call(road, a, 4);
    for (const k of Object.keys(day)) delete day[k];
    setBagEcon(false);
    const b = { [K]: 9 }; const rb = { inventory: b }; bagEconOwn(b, rb); call(road, b, 4);
    if (JSON.stringify(a) !== JSON.stringify(b) || rb._econ || Object.keys(day).length) off.push({ road, on: a, off: b, econ: rb._econ, day: { ...day } });
  }
  setBagEcon(true);
  setBagBook(null);
  check('10. with `econ: false` every road moves the same bag and books nothing', off.length === 0, off.slice(0, 5));
}

/* ══════════ R. THE RUNNING ROOM (v2.3.6440, card DG PR 1) ══════════
   The tour (testroom.mjs playTour: a quest handed in) played on a guarded
   room.  A second writer of the bag planted on its paths is refused there,
   however it is spelled (Object.assign, `||=`, a computed key, an alias, a
   destructure, `delete`), and fails this suite: testroom.mjs "THE RUNNING
   ROOM REFUSES".  Break proof: plants1.json (tools/dev/plants/). */
{
  const t = await playTour({ tag: 'bag' });
  check('R. the tour plays under the running room\'s guard', roomGuard.armed());
  check('R. ...the guard is ON the tour\'s record (coins its accessor, the bag its Proxy, the room\'s map the guarded one: the purpose review, sitting 56)', roomGuard.holds(t.ps, t.room).length === 0, roomGuard.holds(t.ps, t.room));
  check('R. ...each of its steps did what it does (a quest handed in, paid)', t.steps.length > 0 && t.steps.every((x) => x.paid), t.steps);
  check('R. ...and no write of a guarded field was refused (testroom.mjs)', roomGuard.refusals().length === 0, roomGuard.refusals().slice(0, 5));
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);

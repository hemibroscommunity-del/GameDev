/* ═══ v2.3.7191 (card PERF PR 12): THE TEACHING ASKS THE QUEST ROAD AGAIN WHEN ITS ANSWER CAN HAVE CHANGED ═══
 *
 * The first-time teaching (deskTeach.js: the gold rings on a quest's
 * resource, the arrow on the screen's edge, the minimap's pulsing marks)
 * asks the quest road where it leads on its 200 ms look.  v2.3.7182 kept the
 * answer while "zone | the player's 48 px cell | quests | the nodes' count"
 * and the node list were the same.  Its quests term read
 * `S.rpg.quests.active`, a shape nothing writes (the quests are
 * `rpg._quests`), so it was always empty and the answer was kept for as long
 * as the player stood in one cell: with the real quest table, landing the
 * fish of life_1 ("a fish, then a log") moves the road from the water to a
 * tree, and nothing in that key moves (run once in node against the quest
 * table; the rings staying on the water were not seen on a phone).
 * The rule now (src/game/teachRoute.js) is a key of what can be named AND a
 * life of one second, since a quest's own check may read anything.
 *
 *   1. THE KEY (teachRouteKey): it changes with the zone, the cell, the
 *      nodes' count, a quest's status, the worker's quest counters, the
 *      tracked quest, the level, the record coming, the bag -- and not with
 *      the pools, gold, a step inside a cell, or the shape v2.3.7182 read.
 *   2. THE LIFE (teachRouteKept): the same key and the same list, and
 *      younger than TEACH_ROUTE_LIFE_MS; a clock set back asks again.
 *   3. PLAYED on the teaching's 200 ms, the way deskTeach uses the two,
 *      beside v2.3.7182's own cache on the same play: standing, the fish
 *      landed, a tree felled by another player (a flag flipped in place, in
 *      no key), a quest tracked, the list sent again, a walk.
 *   4. THE TEXT: deskTeach keeps the answer by teachRouteKey and
 *      teachRouteKept and stamps it; the dead term is gone (each RED on
 *      v2.3.7182); the road still reads what the key names.
 * Break proofs (each one run, 2026-12-08, in a copy of the tree, so no file
 * another suite reads was broken meanwhile; after "->", the checks that went
 * red). v2.3.7182's deskTeach.js back -> 4a, 4b, 4c, 4e. In teachRoute.js:
 * the bag out of the key -> 1h, 3b; the statuses out of the key -> 1d; a
 * kept answer never ends -> 2b, 2d, 3a, 3c, 3d, 3e; the tracked quest out of
 * the key -> 1f, 3d; the list's identity not asked -> 2c, 3e; a clock set
 * back keeps the answer -> 2d; the level and the record out of the key ->
 * 1g; the worker's counters out of the key -> 1e; the shape nothing writes
 * read again -> 1d, 1i; a life of five seconds -> 2e, 3a, 3d, 3e; the cell
 * out of the key -> 1b, 3f; the player's exact place in the key -> 1c;
 * nothing is ever kept (five asks a second, as before v2.3.7182) -> 2a, 3a,
 * 3d, 3e; teachRoute.js imports a module -> 4f. In deskTeach.js: the answer
 * not stamped -> 4b; the tracked quest not handed to the key -> 4a; the
 * answer kept by the bare key again -> 4a; the look's clock not handed on ->
 * 4b; v2.3.7182's quests term back -> 4a, 4c; the road asked a second time,
 * outside the kept answer -> 4d; the tracked quest imported from elsewhere
 * -> 4e. In questWays.js (not this change's file: in the copy only): the
 * road reads the level another way -> 4g.
 *
 * Pure node: teachRoute.js has no imports. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { teachRouteKey, teachRouteKept, TEACH_ROUTE_LIFE_MS } from '../../src/game/teachRoute.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

/* a new player by the water in BroTown, life_1 in hand: a fishing spot and two trees near */
const mkS = () => ({
  currentZone: 'wheel', player: { x: 1210, y: 820 }, _rpgFromServer: true,
  gatherNodes: [{ x: 1200, y: 900, alive: true, nodeType: 'fishSpot' }, { x: 1400, y: 800, alive: true, nodeType: 'tree' }, { x: 1900, y: 800, alive: true, nodeType: 'tree' }],
  rpg: { level: 1, hp: 90, maxHp: 100, mana: 50, stamina: 50, coins: 10, _quests: { life_1: 'active' }, _questKills: {}, inventory: {} },
});
const moved = (change, tracked) => { const S = mkS(); const a = teachRouteKey(S, tracked || null); change(S); return a !== teachRouteKey(S, tracked || null); };

/* ── 1. the key ── */
{
  check('1a the same state is the same key', teachRouteKey(mkS(), null) === teachRouteKey(mkS(), null));
  check('1b the zone, the 48 px cell (each way) and the nodes\' count change the key, as in v2.3.7182',
    moved((S) => { S.currentZone = 'dungeon_1'; }) && moved((S) => { S.player.x += 48; }) && moved((S) => { S.player.y += 48; }) && moved((S) => { S.gatherNodes.push({ x: 1, y: 1, alive: true, nodeType: 'tree' }); }));
  check('1c a step inside one cell does not', !moved((S) => { S.player.x += 20; S.player.y += 20; }));
  check('1d a quest taken, made ready and handed in each change the key (RED on v2.3.7182: its quests term read a shape nothing writes)',
    moved((S) => { S.rpg._quests.beast_1 = 'active'; }) && moved((S) => { S.rpg._quests.life_1 = 'complete'; }) && moved((S) => { S.rpg._quests.life_1 = 'turnedIn'; }));
  check('1e the worker\'s quest counters change the key (a kill counted, a trap sprung)', moved((S) => { S.rpg._questKills.mayor_2 = 1; }) && moved((S) => { S.rpg._questKills = { beast_2: 2 }; }));
  check('1f the tracked quest changes the key: the road leads to it first',
    teachRouteKey(mkS(), 'beast_1') !== teachRouteKey(mkS(), null) && teachRouteKey(mkS(), 'beast_1') !== teachRouteKey(mkS(), 'life_1'));
  check('1g the level (a quest above yours leads last) and the worker\'s record coming change the key', moved((S) => { S.rpg.level = 2; }) && moved((S) => { S._rpgFromServer = false; }));
  check('1h the bag changes the key: the fish landed, the second log (a step is most often "hold N of something") (RED on v2.3.7182)',
    moved((S) => { S.rpg.inventory.fish_minnow = 1; }) && moved((S) => { S.rpg.inventory.wood_pine_log = 1; S.rpg.inventory.wood_pine_log = 2; }) && !moved((S) => { S.rpg.inventory.fish_minnow = 0; }));
  check('1i nothing else moves it: the pools, gold, the shape v2.3.7182 read (`rpg.quests.active`), monsters, chat',
    !moved((S) => { S.rpg.hp = 1; S.rpg.mana = 0; S.rpg.stamina = 0; S.rpg.coins = 999; S.rpg.quests = { active: { life_1: { count: 3 } } }; S.monsters = [{}]; S.chatLog = [{}]; }));
  check('1j a key is made with no state, no character, no player (the teaching is told so before it asks)',
    typeof teachRouteKey(null, null) === 'string' && typeof teachRouteKey({}, null) === 'string' && typeof teachRouteKey({ rpg: {} }, 'a') === 'string');
}

/* ── 2. the life ── */
{
  const nodes = [];
  const c = { key: 'k', nodes, at: 5000 };
  check('2a the same key, the same list, younger than its life: kept', teachRouteKept(c, 'k', nodes, 5000) && teachRouteKept(c, 'k', nodes, 5200) && teachRouteKept(c, 'k', nodes, 5000 + TEACH_ROUTE_LIFE_MS - 1));
  check('2b at its life it is asked again (RED on v2.3.7182: kept for as long as you stood)', !teachRouteKept(c, 'k', nodes, 5000 + TEACH_ROUTE_LIFE_MS) && !teachRouteKept(c, 'k', nodes, 99999));
  check('2c another key, another list (the worker sent it again), no kept answer: asked', !teachRouteKept(c, 'k2', nodes, 5200) && !teachRouteKept(c, 'k', [], 5200) && !teachRouteKept(null, 'k', nodes, 5200));
  check('2d a clock set back asks again (never an answer kept until the clock catches up)', !teachRouteKept(c, 'k', nodes, 4999));
  check('2e the life is one second: five of the teaching\'s 200 ms looks', TEACH_ROUTE_LIFE_MS === 1000 && /const TICK_MS = 200;/.test(read('src/ui/deskTeach.js')));
}

/* ── 3. played on the teaching's 200 ms ── */
{
  /* the road, in small: life_1 wants the nearest live fishing spot, then (a fish in the bag) the nearest live tree */
  const road = (S) => {
    const want = (S.rpg.inventory.fish_minnow || 0) >= 1 ? 'tree' : 'fishSpot';
    let best = null, bd = Infinity;
    for (const n of S.gatherNodes) { if (!n.alive || n.nodeType !== want) continue; const d = Math.hypot(n.x - S.player.x, n.y - S.player.y); if (d < bd) { bd = d; best = n; } }
    return best ? want + '@' + best.x : null;
  };
  /* the teaching's use of the two (deskTeach.js resourceTick), and v2.3.7182's cache as it shipped */
  const mkNow = () => { const rc = { key: '', pt: null, nodes: null, at: 0 }; const t = { asks: 0 };
    t.look = (S, tracked, now) => { const key = teachRouteKey(S, tracked); if (!teachRouteKept(rc, key, S.gatherNodes, now)) { t.asks++; rc.pt = road(S); rc.key = key; rc.nodes = S.gatherNodes; rc.at = now; } return rc.pt; };
    return t; };
  const mkWas = () => { const rc = { key: '', pt: null, nodes: null }; const t = { asks: 0 };
    t.look = (S) => {
      const q = S.rpg && S.rpg.quests; let qSig = '';
      if (q && q.active) { for (const k in q.active) qSig += k + ':' + (q.active[k] && q.active[k].count || 0) + ';'; }
      const key = (S.currentZone || '') + '|' + ((S.player.x / 48) | 0) + '|' + ((S.player.y / 48) | 0) + '|' + qSig + '|' + (S.gatherNodes ? S.gatherNodes.length : 0);
      if (!(rc.key === key && rc.nodes === S.gatherNodes)) { t.asks++; rc.pt = road(S); rc.key = key; rc.nodes = S.gatherNodes; }
      return rc.pt; };
    return t; };
  /* `looks` looks 200 ms apart; `step(S, i, tracked)` changes the world before look i; answers what each cache
     said at each look, how many of each one's answers were not the road's own at that look, and at which looks
     the road was asked */
  const play = (looks, step) => {
    const S = mkS(); const now = mkNow(), was = mkWas(); const tr = { id: null };
    const out = { now: [], was: [], wrongNow: 0, wrongWas: 0, askedAt: [] };
    for (let i = 0; i < looks; i++) {
      if (step) step(S, i, tr);
      const truth = road(S);
      const before = now.asks;
      const a = now.look(S, tr.id, 10000 + i * 200), b = was.look(S);
      if (now.asks > before) out.askedAt.push(i);
      out.now.push(a); out.was.push(b);
      if (a !== truth) out.wrongNow++;
      if (b !== truth) out.wrongWas++;
    }
    out.asksNow = now.asks; out.asksWas = was.asks;
    return out;
  };
  const stand = play(51, null);
  check('3a standing for 10 s: the road is asked once a second, at every fifth look, 11 times in 51 (v2.3.7182: once; before it: 51)',
    stand.asksNow === 11 && stand.askedAt.every((at, n) => at === n * 5) && stand.asksWas === 1 && stand.wrongNow === 0, { now: stand.asksNow, at: stand.askedAt, was: stand.asksWas });
  const fish = play(51, (S, i) => { if (i === 12) S.rpg.inventory.fish_minnow = 1; });
  check('3b the fish landed while standing: the road is asked at that look and leads to the tree (v2.3.7182: the water, at every one of the ' + fish.wrongWas + ' looks after)',
    fish.now[11] === 'fishSpot@1200' && fish.now[12] === 'tree@1400' && fish.askedAt.includes(12) && fish.wrongNow === 0 && fish.was[50] === 'fishSpot@1200' && fish.wrongWas === 39,
    { at: fish.askedAt, wrongNow: fish.wrongNow, wrongWas: fish.wrongWas });
  /* a fish already in the bag; at look 13 another player fells the near tree: its flag flips in place, which no key names */
  const felled = play(51, (S, i) => { if (i === 0) S.rpg.inventory.fish_minnow = 1; if (i === 13) S.gatherNodes[1].alive = false; });
  const firstRight = felled.now.findIndex((a, i) => i >= 13 && a === 'tree@1900');
  check('3c a tree felled by someone else (a flag flipped in place, in no key): the answer is the road\'s again within the life (v2.3.7182: never while you stand)',
    firstRight >= 13 && (firstRight - 13) * 200 < TEACH_ROUTE_LIFE_MS && felled.wrongNow === firstRight - 13 && felled.was[50] === 'tree@1400' && felled.wrongWas === 38,
    { firstRight, wrongNow: felled.wrongNow, wrongWas: felled.wrongWas });
  const track = play(21, (S, i, tr) => { if (i === 7) tr.id = 'beast_1'; });
  check('3d a quest tracked while standing: asked at that look, the seventh (then by the life from it: looks 0, 5, 7, 12, 17; v2.3.7182: look 0 alone)',
    track.askedAt.join() === '0,5,7,12,17' && track.asksWas === 1, { at: track.askedAt, was: track.asksWas });
  const resent = play(21, (S, i) => { if (i === 7) S.gatherNodes = S.gatherNodes.slice(); });
  check('3e the worker sends the node list again: asked at that look, as in v2.3.7182 (the list\'s identity)', resent.askedAt.join() === '0,5,7,12,17' && resent.asksWas === 2, { at: resent.askedAt, was: resent.asksWas });
  const walk = play(21, (S, i) => { if (i > 0) S.player.x += 48; });
  check('3f walking a cell a look: asked at every look, as in v2.3.7182 and before it', walk.asksNow === 21 && walk.asksWas === 21, { now: walk.asksNow, was: walk.asksWas });
}

/* ── 4. the text ── */
{
  const dt = read('src/ui/deskTeach.js');
  const r0 = dt.indexOf('function resourceTick(');
  const r1 = dt.indexOf('S._teachNode = kind || null;', r0);
  const body = r0 >= 0 && r1 > r0 ? dt.slice(r0, r1) : '';
  check('4a the teaching keeps the road\'s answer by teachRouteKey (with the tracked quest) and teachRouteKept (RED on v2.3.7182)',
    /const rKey = teachRouteKey\(S, trackedQuestId\(\)\);/.test(body) && /if \(teachRouteKept\(rc, rKey, S\.gatherNodes, now\)\) \{\s*pt = rc\.pt;\s*kind = rc\.kind;\s*\} else \{/.test(body), { body: body.slice(0, 120) });
  check('4b ...and stamps the answer when it asks, with the look\'s own clock (RED on v2.3.7182: no stamp, no life)',
    /rc\.key = rKey; rc\.pt = pt; rc\.kind = kind; rc\.nodes = S\.gatherNodes; rc\.at = now;/.test(body)
    && /function tick\(\) \{\s*const now = Date\.now\(\);/.test(dt) && /try \{ resourceTick\(S, now\); \} catch \(e\) \{/.test(dt));
  check('4c the dead term is gone: no code reads `rpg.quests` or its `active` (RED on v2.3.7182)',
    body !== '' && !/S\.rpg && S\.rpg\.quests;/.test(dt) && !/q\.active\b/.test(dt) && !/qSig/.test(dt));
  check('4d the road is asked as before, and only when the kept answer is not used',
    /\} else \{\s*pt = null;\s*try \{ pt = questRoutePoint\(S\.currentZone, S\.rpg \|\| null, S\); \} catch \(e\) \{ pt = null; \}/.test(body) && (dt.match(/questRoutePoint\(/g) || []).length === 1);
  check('4e the imports: the key and the life from teachRoute.js, the tracked quest from trackedQuest.js',
    /import \{ teachRouteKey, teachRouteKept \} from '\.\.\/game\/teachRoute\.js';/.test(dt) && /import \{ trackedQuestId \} from '\.\.\/game\/trackedQuest\.js';/.test(dt));
  check('4f teachRoute.js imports nothing', !/^\s*import\s/m.test(read('src/game/teachRoute.js')));
  /* what the key names is what the road reads: a road that reads the quests another way fails here, and the key follows */
  const qr = read('src/game/questRoute.js'), qw = read('src/game/questWays.js');
  check('4g the road reads the quests\' statuses (`rpg._quests`), the tracked quest, the record\'s coming and the level: the key\'s terms',
    /const quests = \(rpg && rpg\._quests\) \|\| null;/.test(qr) && /const tracked = trackedQuestId\(\);/.test(qr) && /if \(S && S\._rpgFromServer === false\) return null;/.test(qr)
    && /return \(\(rpg && Number\(rpg\.level\)\) \|\| 1\) < rec;/.test(qw) && !/rpg\.quests\b/.test(qr) && !/rpg\.quests\b/.test(qw));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all teach-route checks passed');

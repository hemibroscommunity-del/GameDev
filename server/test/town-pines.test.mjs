/* ═══ v2.3.7042: THE PINES WHERE THE OAKS STOOD, THEIR KILL SWITCH (card TRE part 4) ═══
 *
 * Card TRE part 1 (v2.3.7040) made every oak of the town and the commons a
 * tier-1 pine one cuts, added at the END of the commons' baked list; part 2
 * (v2.3.7041) has the page show them to everyone.  CLAUDE.md part 5: every
 * new server behaviour has a kill switch in the live flags, lower case.
 * `townpines: false` (server/src/wheelzone.js _townPinesOn):
 *
 *   1. the bake says where they begin: WHEEL_NODE_TREES.commons, in both
 *      Wheels, and every place from it on is a tier-1 tree;
 *   2. on (the default): state_sync says caps.townpines, the Wheel has them
 *      (wn-commons-<k> for k from WHEEL_NODE_TREES on), and one pays pine wood;
 *   3. thrown live: the cap goes, and a cut of one is refused on both paths
 *      (extraction_start records nothing; node_strike `pines-off`, no wood,
 *      the pine left standing); a commons tree from before card TRE still pays;
 *   4. a Wheel spawned with it thrown has none of them, and every other node
 *      keeps its id and place;
 *   5. back on, the pine pays again;
 *   6. the page: wsClient sets nodeSeen.js's cap from caps.townpines, and
 *      without it no tree is seen by all.
 *
 * BREAK PROOF, each tried by hand, 2026-12-03:
 *   a. _townPinesOn always true                       -> FAIL 3a, 3b, 3c, 4a, 4b
 *   b. node_strike's pines-off refusal removed        -> FAIL 3c
 *   c. _wheelSpawnNodes' skip removed                 -> FAIL 4a, 4b
 *   d. setTownPinesCap's call removed from wsClient   -> FAIL 6a
 *
 * Run: cd server && npm test -- town-pines
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameRoom } from '../src/index.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';
import * as LONG from '../src/wheelspawns.js';
import * as SHORT from '../src/wheelspawns1.js';
import { seenByAll, setTownPinesCap } from '../../src/game/nodeSeen.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const mockState = {
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [],
  acceptWebSocket: () => {},
};
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
const fakeWs = (label) => ({ label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} });
const msgsOfType = (ws, type) => ws.sent.filter((m) => m.type === type);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

/* ── 1: the bake ── */
for (const [name, T] of [['long', LONG], ['short', SHORT]]) {
  const from = T.WHEEL_NODE_TREES && T.WHEEL_NODE_TREES.commons, list = T.WHEEL_NODES.commons;
  check(`1. the ${name} Wheel's bake says where the oaks' pines begin (${from} of ${list.length}), and each from there is a tier-1 tree`,
    typeof from === 'number' && from > 0 && list.length - from === 37 && list.slice(from).every((p) => p[0] === 't' && p[3] === 1)
    && list.slice(0, from).length === from, { from, n: list.length });
}

const FROM = LONG.WHEEL_NODE_TREES.commons;
const room = new GameRoom(mockState, mockEnv);
room._liveFlags = {};
room._fishRand = () => 0.5;
const join1 = async (r, id) => {
  const ws = fakeWs(id);
  r.sessions.set(ws, baseSession());
  await r.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, protocolVersion: 2, ws: [1, 5], data: { x: 1000, y: 1000, z: 'town' } }));
  return ws;
};
const capOf = (ws) => { const s = msgsOfType(ws, 'state_sync').slice(-1)[0]; return s && s.caps ? s.caps.townpines : 'no state_sync'; };

/* ── 2: on ── */
const wsA = await join1(room, 'pa');
check('2a. state_sync says caps.townpines', capOf(wsA) === 1, capOf(wsA));
const nodes = room._ensureZoneNodes(WHEEL_ZONE) || [];
const commons = nodes.filter((n) => /^wn-commons-\d+$/.test(n.id));
const k = (n) => Number(n.id.split('-').pop());
const pines = commons.filter((n) => k(n) >= FROM);
check(`2b. the Wheel has the ${pines.length} pines where the oaks stood, trees all`, pines.length === 37 && pines.every((n) => n.nodeType === 'tree'), pines.length);

const ps = room.playerState.pa;
ps.z = WHEEL_ZONE; ps.dead = false; ps.disconnected = false;
ps.inventory = { woodcutting_axe: 1 };
ps.lifeSkills = {};
const harvest = async (n) => {
  n.alive = true; n.respawnAt = 0;
  ps.x = n.x; ps.y = n.y;
  wsA.sent.length = 0;
  delete room.extractions.pa;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'extraction_start', payload: { nodeId: n.id, zone: WHEEL_ZONE, skill: room._harvestSkillName(n.nodeType) } }));
  const ex = room.extractions.pa;
  const started = !!(ex && ex.nodeId === n.id);
  if (ex) ex.startedAt = Date.now() - ex.openDelayBase - 500;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'node_strike', payload: { id: n.id, zone: WHEEL_ZONE, accuracy: 'good' } }));
  return started;
};
const wood = () => ps.inventory[room._harvestInvKey('tree', 1)] || 0;   /* wood_pine_log */
let was = wood();
await harvest(pines[3]);
check('2c. a pine where an oak stood pays pine wood', wood() > was && pines[3].alive === false, { inv: ps.inventory });

/* ── 3: thrown live ── */
room._liveFlags = { townpines: false };
const wsB = await join1(room, 'pb');
check('3a. thrown: state_sync no longer says caps.townpines', capOf(wsB) === undefined, capOf(wsB));
was = wood();
const started = await harvest(pines[5]);
check('3b. thrown: extraction_start records nothing for a pine where an oak stood', started === false, room.extractions.pa);
check('3c. thrown: node_strike refuses it (`pines-off`): no wood, the pine left standing',
  wood() === was && pines[5].alive === true && (room._lastStrikeFor('pa') || {}).why === 'pines-off', { inv: ps.inventory, last: room._lastStrikeFor('pa') });
const old = commons.find((n) => n.nodeType === 'tree' && k(n) < FROM);
was = wood();
await harvest(old);
check('3d. thrown: a commons tree from before card TRE still pays', !!old && wood() > was, { old: old && old.id, inv: ps.inventory });

/* ── 4: a Wheel spawned with it thrown ── */
const room2 = new GameRoom(mockState, mockEnv);
room2._liveFlags = { townpines: false };
const nodes2 = room2._ensureZoneNodes(WHEEL_ZONE) || [];
const commons2 = nodes2.filter((n) => /^wn-commons-\d+$/.test(n.id));
check(`4a. spawned thrown: none of the oaks' pines (${commons2.length} in the commons, the ${FROM} before them)`,
  commons2.length === FROM && commons2.every((n) => k(n) < FROM), commons2.length);
const byId = new Map(nodes.map((n) => [n.id, n]));
check('4b. ...and every other node keeps its id and place', nodes2.length === nodes.length - 37
  && nodes2.every((n) => byId.has(n.id) && byId.get(n.id).x === n.x && byId.get(n.id).y === n.y && byId.get(n.id).nodeType === n.nodeType), { n2: nodes2.length, n: nodes.length });

/* ── 5: back on ── */
room._liveFlags = {};
was = wood();
await harvest(pines[5]);
check('5. back on: the pine pays again', wood() > was, ps.inventory);

/* ── 6: the page ── */
{
  const WS = readFileSync(join(ROOT, 'src/networking/wsClient.js'), 'utf8');
  check('6a. wsClient sets the page\'s cap from caps.townpines at state_sync', /setTownPinesCap\(!!\(S\._serverCaps && S\._serverCaps\.townpines\)\);/.test(WS));
  const pine = { id: 'wn-commons-' + (FROM + 1), nodeType: 'tree', x: 0, y: 0 };
  setTownPinesCap(false);
  const off = seenByAll(pine);
  setTownPinesCap(true);
  check('6b. without the cap no tree is seen by all; with it the pine is', off === false && seenByAll(pine) === true);
}

if (room.alive) room.alive = false;
console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);

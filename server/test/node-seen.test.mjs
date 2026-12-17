/* ═══ v2.3.7041: THE PINES ROUND BROTOWN ARE SEEN BY EVERYONE (card TRE part 2) ═══
 *
 * The owner, about 13:58 UTC 2026-12-02, to "show these pines to everyone,
 * and only let players with an axe cut them": "Yes show pines".
 * src/game/nodeSeen.js is the rule, src/data/lifeSkills.js nodeShown its one
 * reading for a bag (with `?seenpines=0`); the callers read it.
 *
 *   1. which nodes: a tree under a worker id `wn-commons-<k>`, and nothing
 *      else (another land, another kind, a local id, a near-miss name);
 *   2. nodeSeen: with the tool every node; without it the commons' trees
 *      only; with the switch thrown (on false) none of them;
 *   3. the bakes: every tree of the commons, under the id the worker gives
 *      it (wheelzone.js), is one, in both Wheels, the oaks' pines of card
 *      TRE part 1 among them; no other land's node is;
 *   4. nodeShown for a bag: a fresh bag sees the commons' pines and no other
 *      resource; an axe sees every tree; and hasGatherTool (a target, a cut,
 *      a mark) still says no to a commons pine without the axe;
 *   5. a try (a tap in reach): a seen pine with no axe is taken and floats
 *      the owner's word (about 14:05 UTC: "just make message pop up saying
 *      you need the axe if you try"); with the axe, a campfire, another
 *      land's tree or a rock, not taken and no word;
 *      Attack pressed beside one (5d-5f): the nearest seen pine in reach,
 *      only under the harvest's gate and when nothing else is the button's;
 *   6. the wiring, read by system: the renderer draws nodeShown's, the walk
 *      is stopped by nodeShown's, a tap takes what is drawn and asks
 *      tryWithoutTool before any start, the Attack button's node, the
 *      minimap and a quest's road still ask the tool, the label is left to
 *      show (the owner: "still show tree cut icon above tree as if you have
 *      axe"), the switch is `seenpines`, the page keeps the worker's id;
 *   7. `?seenpines=0` thrown: a pine hidden from a bag with no axe again.
 *
 * BREAK PROOF, each tried by hand, 2026-12-02:
 *   a. seenByAll true for any tree                -> FAIL 1c, 2b, 3b, 4a, 4b, 5b
 *   b. nodeSeen ignores `on`                      -> FAIL 2c, 7a
 *   c. the renderer's filter back to hasGatherTool -> FAIL 6a
 *   d. the walk's ellipse back to hasGatherTool    -> FAIL 6b
 *   e. the tap scan back to hasGatherTool          -> FAIL 6c
 *   f. tryWithoutTool ignores hasTool              -> FAIL 5b
 *   h. pressWithoutTool ignores _btnFree          -> FAIL 5e
 *   g. the label hidden without the tool           -> FAIL 6d
 * v2.3.7041 (card TRE part 3, after main's merge, 12-03), tried by hand:
 *   i. desktopControls' E call to pressWithoutTool removed -> FAIL 6h
 *   j. BroTown's nodeReach dep dropped              -> FAIL 6h
 * v2.3.7043 (card TRE part 5; sitting 82's plants, docs/plan/debts.md), tried by hand:
 *   k. effectsRenderer imports `hasGatherTool as nodeShown` -> FAIL 6a0
 *   l. nodeBlockEllipse reads DATA['hasGather' + 'Tool']    -> FAIL 6b
 *
 * Run from the repository's root: cd server && npm test -- node-seen (or node server/test/node-seen.test.mjs)
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seenByAll, nodeSeen, SEEN_AREA, tryWithoutTool, pressWithoutTool, setTownPinesCap } from '../../src/game/nodeSeen.js';
/* v2.3.7042 (card TRE part 4): the page sees the pines only for a worker that says
   caps.townpines (town-pines.test holds the switch): this suite is that worker's page */
setTownPinesCap(true);
import { SAY as SEEN_SAY } from '../../src/data/say/seenPines.js';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';
import { nodeShown, hasGatherTool, NEED_AXE_TEXT } from '../../src/data/lifeSkills.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};

const tree = (id) => ({ id, nodeType: 'tree', x: 0, y: 0, alive: true });

/* ── 1 ── */
check('1a: a commons tree under its worker id is seen by all', seenByAll(tree('wn-commons-0')) && seenByAll(tree('wn-commons-58')));
check('1b: the area is the commons', SEEN_AREA === 'commons');
check('1c: no other land\'s tree, no near-miss name, no local id', !seenByAll(tree('wn-frost-3')) && !seenByAll(tree('wn-commonsx-1')) && !seenByAll(tree('wn-commons-')) && !seenByAll(tree('xwn-commons-1')) && !seenByAll(tree(7)) && !seenByAll(tree(undefined)));
check('1d: a commons rock or fishing spot is not', !seenByAll({ id: 'wn-commons-1', nodeType: 'oreVein' }) && !seenByAll({ id: 'wn-commons-1', nodeType: 'fishSpot' }));
check('1e: nothing is nothing', !seenByAll(null) && !seenByAll(undefined) && !seenByAll({}));

/* ── 2 ── */
check('2a: with the tool, every node', nodeSeen(tree('wn-frost-3'), true) && nodeSeen({ id: 'wn-ember-1', nodeType: 'oreVein' }, true) && nodeSeen(tree('wn-commons-1'), true, false));
check('2b: without it, the commons\' trees only', nodeSeen(tree('wn-commons-4'), false) && !nodeSeen(tree('wn-frost-3'), false) && !nodeSeen({ id: 'wn-commons-1', nodeType: 'oreVein' }, false));
check('2c: the switch thrown: none of them', !nodeSeen(tree('wn-commons-4'), false, false));

/* ── 3: the bakes, under the worker's ids ── */
{
  const wz = read('server/src/wheelzone.js');
  check('3a: the worker names a node wn-<area>-<k>, k its place in the area\'s list', /id: 'wn-' \+ area \+ '-' \+ k,/.test(wz));
  for (const file of ['wheelspawns.js', 'wheelspawns1.js']) {
    const m = await import('../../server/src/' + file);
    const N = m.WHEEL_NODES;
    let pines = 0, bad = [], other = [];
    for (const area of Object.keys(N)) {
      (N[area] || []).forEach((p, k) => {
        const kind = p[0] === 't' ? 'tree' : p[0] === 'o' ? 'oreVein' : 'fishSpot';
        const n = { id: 'wn-' + area + '-' + k, nodeType: kind };
        const s = seenByAll(n);
        if (area === 'commons' && kind === 'tree') { if (s) pines++; else bad.push(n.id); }
        else if (s) other.push(n.id);
      });
    }
    check('3b: ' + file + ': every commons tree is seen by all (37 oak pines and the grove), and no other node', pines >= 43 && bad.length === 0 && other.length === 0, { pines, bad, other: other.slice(0, 5) });
  }
}

/* ── 4: for a bag ── */
{
  const fresh = { inventory: {} };
  const axe = { inventory: { woodcutting_axe: 1 } };
  check('4a: a fresh bag sees a commons pine, and no other land\'s tree, rock or spot', nodeShown(fresh, tree('wn-commons-40')) && !nodeShown(fresh, tree('wn-frost-2')) && !nodeShown(fresh, { id: 'wn-commons-2', nodeType: 'oreVein' }) && !nodeShown(fresh, { id: 'wn-commons-3', nodeType: 'fishSpot' }));
  check('4b: no bag at all: the same', nodeShown(null, tree('wn-commons-40')) && !nodeShown(null, tree('wn-frost-2')));
  check('4c: an axe sees every tree', nodeShown(axe, tree('wn-commons-40')) && nodeShown(axe, tree('wn-frost-2')));
  check('4d: the cut is still the tool\'s: no axe, no target', !hasGatherTool(fresh, 'tree') && hasGatherTool(axe, 'tree'));
}

/* ── 5: a try (a tap in reach) ── */
{
  const words = [];
  const deps = { float: (S, key, x, y, now, d) => { words.push({ key, text: d.word, push: typeof d.push }); return true; },
    place: (box, n) => ({ x: n.x, y: n.y - 40 }), box: () => null, push: () => {}, text: SEEN_SAY['seenPines.needAxe'] };
  const S = {};
  check('5a: a seen pine tried with no axe is taken, and its word floats (the owner\'s)', tryWithoutTool(S, tree('wn-commons-7'), false, 1, deps) === true
    && words.length === 1 && words[0].key === 'tool:wn-commons-7' && words[0].text === 'You need the axe', words);
  check('5b: with the axe, a campfire, another land\'s tree, a rock: not taken, no word', tryWithoutTool(S, tree('wn-commons-7'), true, 2, deps) === false
    && tryWithoutTool(S, { nodeType: 'campfire', x: 0, y: 0 }, false, 3, deps) === false
    && tryWithoutTool(S, tree('wn-frost-1'), false, 4, deps) === false
    && tryWithoutTool(S, { id: 'wn-commons-2', nodeType: 'oreVein' }, false, 5, deps) === false && words.length === 1, words);
  const bad = { ...deps, place: () => { throw new Error('x'); } };
  check('5c: the word\'s own trouble still takes the try', tryWithoutTool(S, tree('wn-commons-7'), false, 6, bad) === true);
}

/* ── 5d-5g: Attack pressed beside a pine, no axe ── */
{
  const words = [];
  const mk = (over) => ({ now: 10, hasTool: (rpg, t) => !!(rpg && rpg.axe) && t === 'tree', reach: (S, n) => (n.far ? null : Math.abs(n.x)),
    float: (S, key) => { words.push(key); return true; }, place: (b, n) => ({ x: n.x, y: n.y }), box: () => null, push: () => {}, text: 'You need the axe', ...over });
  const pine = (k, x, extra) => ({ ...tree('wn-commons-' + k), x, ...extra });
  const S = (over) => ({ rpg: {}, _btnFree: true, gatherNodes: [pine(1, 50), pine(2, 20), pine(3, 5, { far: true }), pine(4, 1, { alive: false }), { ...tree('wn-frost-1'), x: 0 }], ...over });
  const sw = {};
  check('5d: the press takes the nearest seen pine in reach (not one out of reach, cut down, or another land\'s), floats the word, marks the swipe a harvest',
    pressWithoutTool(S(), sw, mk()) === true && words[0] === 'tool:wn-commons-2' && sw.harvest === true, { words, sw });
  check('5e: not taken under a lock or a monster near (no _btnFree), while a harvest runs or is offered, or with the axe',
    !pressWithoutTool(S({ _btnFree: false }), {}, mk()) && !pressWithoutTool(S({ _extraction: {} }), {}, mk())
    && !pressWithoutTool(S({ _btnHarvest: true }), {}, mk()) && !pressWithoutTool(S({ rpg: { axe: 1 } }), {}, mk()) && words.length === 1, words);
  check('5f: no seen pine in reach: not taken', !pressWithoutTool(S({ gatherNodes: [pine(3, 5, { far: true })] }), {}, mk()));
}

/* ── 6: the wiring, read by system ── */
{
  const UI = [...readSystem('ui').values()].join('\n');
  const RENDER = [...readSystem('render').values()].join('\n');
  /* v2.3.7043 (card TRE part 5; sitting 82): `nodeShown` is lifeSkills.js's own wherever it is read -- never
     another function under its name (an `as nodeShown` alias, or a local one), which 6a-6c's text would pass */
  const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const aliased = [UI, RENDER].map(code).filter((t) => /\bas\s+nodeShown\b|\b(?:function|var|let|const)\s+nodeShown\b|\bnodeShown\s*=[^=]/.test(t)).length;
  check('6a0: nodeShown is lifeSkills.js\'s own where the renderer and the screens read it (no alias, no local one; imported by name)',
    aliased === 0 && /import \{ nodeShown \} from '@\/data\/lifeSkills\.js';/.test(RENDER) && /\n\s*nodeShown \/\*[^*]*\*\/,\n/.test(UI), { aliased });
  check('6a: the renderer draws nodeShown\'s', /const nodes = _allNodes\.filter\(\(n\) => nodeShown\(_rpg, n\) && \(!_near \|\| _near\(n\)\)\);/.test(RENDER));
  const ell = (UI.match(/function nodeBlockEllipse\(S, n\) \{[\s\S]*?\n\}/) || [''])[0];
  /* v2.3.7043: ...and the ellipse asks nothing else of the tool: no hasGatherTool by any name or key (a computed
     `DATA['hasGather' + 'Tool']` hid from the call's text), no member read by a quoted key */
  const ellCode = code(ell);
  check('6b: what is drawn stops the walk (nodeBlockEllipse reads nodeShown, and nothing else of the tool)',
    /if \(!nodeShown\(S && S\.rpg, n\)\) return null;/.test(ellCode) && !/hasGather|GatherTool|\[\s*['"`]|\bDATA\b/.test(ellCode), ell.slice(0, 200));
  const tap = (UI.match(/var _tapHarvestAtCss = useCallback\(function \(cssX, cssY\) \{[\s\S]*?\n  \}, \[\]\);/) || [''])[0];
  const tried = tap.indexOf('tryWithoutTool('), start = tap.indexOf('_startExtraction(');
  check('6c: a tap takes what is drawn; a try without the tool returns before any start; the Attack button\'s node still asks the tool',
    /if \(n !== _S\._campfire && n\.nodeType && !nodeShown\(_S\.rpg, n\)\) return;/.test(UI)
    && /if \(_S\._extraction \|\| tryWithoutTool\(_S, _tapNodeBest, hasGatherTool\(_S\.rpg, _tapNodeBest\.nodeType\), Date\.now\(\),\s*\{ float: tooFarWord, place: tooFarPlace, box: nodeWorldBox, push: pushDmgPopup, text: NEED_AXE_TEXT \}\)\) return true;/.test(tap)
    && tried > 0 && start > tried
    && /_pn\.nodeType && !hasGatherTool\(S\.rpg, _pn\.nodeType\)\) _pn = null;/.test(UI), { tried, start });
  check('6c1: the word is the owner\'s, from its table', NEED_AXE_TEXT === 'You need the axe' && SEEN_SAY['seenPines.needAxe'] === NEED_AXE_TEXT && /text: NEED_AXE_TEXT \}\)\)\)\) return;/.test(UI));
  /* v2.3.7041 (after main's merge, 12-03): the press is folded with `bSwipe.harvest = false`, so it is asked
     before the harvest's own branch (the two never both take a press: pressWithoutTool refuses under _btnHarvest, 5e) */
  check('6c2: Attack\'s press asks pressWithoutTool after the extraction\'s return and before the harvest\'s branch and the engage; the gate is kept with _monNear',
    /if \(\(bSwipe\.harvest = !!\(Sb && !_ctxPress && pressWithoutTool\(Sb, bSwipe, \{ now: Date\.now\(\), hasTool: hasGatherTool, reach: nodeReachDist,/.test(UI)
    && UI.indexOf('pressWithoutTool(Sb, bSwipe') > UI.indexOf('if (Sb && Sb._extraction && !_ctxPress) { bSwipe.harvest = true; return; }')
    && UI.indexOf('pressWithoutTool(Sb, bSwipe') < UI.indexOf("ctxTap({ kind: 'node', thing: Sb._nearNode") && UI.indexOf('pressWithoutTool(Sb, bSwipe') < UI.indexOf('THE PRESS ENGAGES BEFORE IT ATTACKS')
    && /var _monNear = !!\(S\.monsters && S\.player && hasNearbyLiveMonster\(S\.monsters, S\.player\.x, S\.player\.y, DATA\.TARGET_PERIMETER_PX \|\| 220\)\);\s*S\._btnFree = !\(_lockHeld \|\| _monNear\);/.test(UI));
  const nl = readSystem('render');
  const labels = [...nl.entries()].filter(([f]) => /nodeLabels\.js$/.test(f)).map(([, t]) => t).join('');
  check('6d: the label is not held to the tool (the badge shows over a seen pine)', labels.length > 0 && !/hasGatherTool\(/.test(labels));
  /* v2.3.7198: the three common tool checks are cached once per minimap draw.
     Run the real filter with each tool individually available, including a fallback. */
  const cache = RENDER.match(/const _rpg = S\.rpg \|\| null;\s*const _canTree = hasGatherTool[^;]+;\s*const _canOre = hasGatherTool[^;]+;\s*const _canFish = hasGatherTool[^;]+;/);
  const gate = RENDER.match(/if \(nt === 'tree' \? !_canTree[^\n]+?\) continue;/);
  const canMark = cache && gate && new Function('S', 'hasGatherTool', 'nt',
    cache[0] + '\n' + gate[0].replace('continue;', 'return false;') + '\nreturn true;');
  const kinds = ['tree', 'oreVein', 'fishSpot', 'other'];
  check('6e: the minimap and a quest\'s road still ask the tool',
    !!canMark && kinds.every(want => kinds.every(kind =>
      canMark({ rpg: { want } }, (rpg, node) => rpg.want === node, kind) === (kind === want))) &&
    /!hasGatherTool\(rpg, want\)/.test([...readSystem('quests').values()].join('\n')));
  check('6f: the switch is `seenpines`, read once', /const SEEN_PINES_ON = \(\(\) => \{ try \{ return !sw\('seenpines'\); \}/.test([...readSystem('data').values()].join('\n')));
  /* v2.3.7041 (card TRE part 3): a computer's E beside a seen pine with no axe asks the same pressWithoutTool, after the
     interact chain and before the townsperson's hint; BroTown hands it the reach and the box */
  const DESK = [...readSystem('desktop').values()].join('\n');
  const eAt = DESK.indexOf('pressWithoutTool(S, null'), chainAt = DESK.indexOf('if (runInteract()) {'), hintAt = DESK.indexOf('if (S._nearNpc && deps.pushNpcMsg)');
  check('6h: E beside a seen pine with no axe says the word (desktopControls), BroTown passing nodeReach and nodeBox',
    /if \(deps\.nodeReach && pressWithoutTool\(S, null, \{ now: Date\.now\(\), hasTool: hasGatherTool, reach: deps\.nodeReach,\s*float: tooFarWord, place: tooFarPlace, box: deps\.nodeBox, push: pushDmgPopup, text: NEED_AXE_TEXT \}\)\) return;/.test(DESK)
    && chainAt > 0 && eAt > chainAt && hintAt > eAt
    && /nodeReach: nodeReachDist,\s*nodeBox: nodeWorldBox,/.test(UI), { eAt, chainAt, hintAt });
  const WIRE = [...readSystem('wire').values()].join('\n');
  check('6g: the page keeps the worker\'s id on its node (every applier)', (WIRE.match(/local\.id = n\.id;/g) || []).length >= 3);
}

/* ── 7: ?seenpines=0, thrown: the old rule ── */
{
  const was = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { value: { search: '?seenpines=0' }, configurable: true, writable: true });
  const L = await import('../../src/data/lifeSkills.js?seenpines-thrown');
  if (was) Object.defineProperty(globalThis, 'location', was); else delete globalThis.location;
  check('7a: ?seenpines=0: a commons pine is hidden from a bag with no axe again', !L.nodeShown({ inventory: {} }, tree('wn-commons-40')));
  check('7b: ...and drawn for the axe, as every tree', L.nodeShown({ inventory: { woodcutting_axe: 1 } }, tree('wn-commons-40')));
  check('7c: unthrown, this suite\'s own copy still sees it', nodeShown({ inventory: {} }, tree('wn-commons-40')));
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);

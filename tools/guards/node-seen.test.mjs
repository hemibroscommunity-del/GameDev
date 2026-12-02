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
 *   5. the wiring, read from the source: the renderer draws nodeShown's, the
 *      walk is stopped by nodeShown's, a tap and the Attack button's node
 *      still ask the tool, the label, the minimap and a quest's road still
 *      ask the tool, the switch is `seenpines`, and the page keeps the
 *      worker's id on its node.
 *
 * BREAK PROOF, each tried by hand, 2026-12-02:
 *   a. seenByAll true for any tree                -> FAIL 1c, 2b, 3b, 4a, 4b
 *   b. nodeSeen ignores `on`                      -> FAIL 2c
 *   c. the renderer's filter back to hasGatherTool -> FAIL 5a
 *   d. the walk's ellipse back to hasGatherTool    -> FAIL 5b
 *   e. the tap scan reads nodeShown                -> FAIL 5c
 *   f. the label made for a pine without an axe    -> FAIL 5d
 *
 * Run from the repository's root: node tools/guards/node-seen.test.mjs
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seenByAll, nodeSeen, SEEN_AREA } from '../../src/game/nodeSeen.js';
import { nodeShown, hasGatherTool } from '../../src/data/lifeSkills.js';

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

/* ── 5: the wiring ── */
{
  const fx = read('src/rendering/systems/effectsRenderer.js');
  check('5a: the renderer draws nodeShown\'s, not the tool\'s', /const nodes = _allNodes\.filter\(\(n\) => nodeShown\(_rpg, n\) && \(!_near \|\| _near\(n\)\)\);/.test(fx) && !/hasGatherTool\(/.test(fx));
  const bt = read('src/ui/BroTown.jsx');
  const ell = (bt.match(/function nodeBlockEllipse\(S, n\) \{[\s\S]*?\n\}/) || [''])[0];
  check('5b: what is drawn stops the walk (nodeBlockEllipse reads nodeShown)', /if \(!nodeShown\(S && S\.rpg, n\)\) return null;/.test(ell) && !/hasGatherTool\(/.test(ell), ell.slice(0, 200));
  check('5c: a tap and the Attack button\'s node still ask the tool', /if \(n !== _S\._campfire && n\.nodeType && !hasGatherTool\(_S\.rpg, n\.nodeType\)\) return;/.test(bt) && /_pn\.nodeType && !hasGatherTool\(S\.rpg, _pn\.nodeType\)\) _pn = null;/.test(bt));
  const nl = read('src/rendering/nodeLabels.js');
  check('5d: no label over a node you have no tool for, nor its name', /\|\| !hasGatherTool\(\(S && S\.rpg\) \|\| null, node\.nodeType\)\) \{ if \(root && !root\.destroyed\) root\.visible = false; return; \}/.test(nl) && /if \(!hasGatherTool\(S\.rpg \|\| null, n\.nodeType\)\) continue;/.test(nl));
  check('5e: the minimap and a quest\'s road still ask the tool', /if \(!hasGatherTool\(S\.rpg \|\| null, n\.nodeType\)\) continue;/.test(read('src/rendering/systems/wheelMinimap.js')) && /!hasGatherTool\(rpg, want\)/.test(read('src/game/questRoute.js')));
  check('5f: the switch is `seenpines`, read once', /const SEEN_PINES_ON = \(\(\) => \{ try \{ return !sw\('seenpines'\); \}/.test(read('src/data/lifeSkills.js')));
  const ws = read('src/networking/wsClient.js'), ns = read('src/networking/nodeSync.js');
  check('5g: the page keeps the worker\'s id on its node (every applier)', (ws.match(/local\.id = n\.id;/g) || []).length >= 2 && /local\.id = n\.id;/.test(ns));
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);

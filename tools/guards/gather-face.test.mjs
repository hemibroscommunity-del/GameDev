/* ═══ v2.3.6952: THE ATTACK BUTTON'S FACE AT A RESOURCE (card OG part 32; src/game/gatherFace.js) ═══
 *
 * The owner, 2026-12-02: "Tree cutting showed depressed button without
 * pushing it yet and switched to sword icon though I was wielding staff".
 * Played on the module itself (the orchestrator's four rows), and the page's
 * wiring read off its files:
 *
 *   1. AT A RESOURCE, no thumb: the skill's picture, the weapon in hand's
 *      face kept (a staff the staff's, a bow the bow's), the tool flag on,
 *      NOT pressed; a campfire cooks;
 *   2. THE THUMB DOWN, CUTTING: pressed; through the chop the picture is
 *      'none' (the cue's) on the weapon in hand's face, the tool flag on;
 *   3. THE RESOURCE DOWN (not alive, or waiting to come back) or out of
 *      reach (no harvest gate): the weapon's own picture, the tool flag off;
 *      a tap's act (a door) as before;
 *   4. NEVER THE SWORD with a staff or a bow in hand, at any of the moments;
 *   5. THE SWITCH (`?toolface=0`): no weapon face and no tool flag (the old
 *      CSS, the empty well); the picture and the pressed look the same;
 *   6. THE STAMP: data-rweapon and data-rtool written only on a change, taken
 *      off when null;
 *   7. THE WIRING, off the files: BroTown asks the rule for data-ricon and
 *      data-pressed and stamps it; game.css's empty well never shows under
 *      data-rtool, and its rules show the weapon in hand's face and the cap;
 *      the cap is drawn in Attack's face (controlSkin PadSkin); the switch
 *      has its row.
 *
 * A guard under tools/guards (server/test/run.mjs runs it; nothing deploys).
 *
 * Mutants (v2.3.6952; 20 of gatherFace.js's lines, each changed alone by a
 * script, the suite run): the node's alive, respawnAt (< to <=, dropped) and
 * skill terms, the tool flag without the chop or the switch, the weapon face
 * without the switch, the press always on or truthy, the staff's face the
 * sword's, a plain lookup for the slot ('__proto__'), the chop's 'none', the
 * act dropped, the switch's default, the stamp's compare, removal and wrote
 * flag, its element guard: every one red.  One survivor, `!i.ex &&` in `at`,
 * was an equivalent (the chop wins first): removed from the module.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readSystem } from './lib/filesOf.mjs';
import { gatherFace, gatherFaceStamp, facePressed, weaponFaceOf, nodeUp } from '../../src/game/gatherFace.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(join(ROOT, p), 'utf8');
let passes = 0, failures = 0;
function check(name, ok, info) {
  if (ok) { passes++; console.log('PASS  ' + name); }
  else { failures++; console.log('FAIL  ' + name + (info !== undefined ? '  ' + JSON.stringify(info) : '')); }
}

const NOW = 1_000_000;
const tree = { alive: true, respawnAt: 0, nodeType: 'tree' };
const base = { on: true, ex: false, harvest: false, node: null, now: NOW, skill: null, act: null, weapon: 'w-staff', slot: 'staff', thumb: false };
const F = (o) => gatherFace(Object.assign({}, base, o));

/* 1 */
{
  const a = F({ harvest: true, node: tree, skill: 'woodcutting' });
  check('1a. at a tree in reach, no thumb: the axe\'s picture, the staff\'s face, the tool flag, not pressed',
    a.ricon === 'woodcutting' && a.weapon === 'staff' && a.tool === '1' && a.pressed === null, a);
  const b = F({ harvest: true, node: tree, skill: 'mining', slot: 'ranged', weapon: 'w-bow' });
  check('1b. a bow in hand at a vein: the pick\'s picture on the bow\'s face', b.ricon === 'mining' && b.weapon === 'bow' && b.tool === '1', b);
  const c = F({ harvest: true, node: { alive: true }, skill: 'cooking', slot: 'melee', weapon: 'w-sword' });
  check('1c. a campfire cooks, a sword in hand the sword\'s face', c.ricon === 'cooking' && c.weapon === 'sword' && c.tool === '1', c);
}
/* 2 */
{
  const a = F({ harvest: true, node: tree, skill: 'woodcutting', thumb: true });
  check('2a. the thumb down at the tree: pressed', a.pressed === '1' && a.ricon === 'woodcutting', a);
  const b = F({ ex: true, harvest: false, node: null, thumb: true });
  check('2b. cutting, the thumb down: pressed, the cue\'s picture (none) on the staff\'s face, the tool flag', b.pressed === '1' && b.ricon === 'none' && b.weapon === 'staff' && b.tool === '1', b);
  const c = F({ ex: true, thumb: false });
  check('2c. cutting, the thumb up: not pressed', c.pressed === null && c.tool === '1' && c.weapon === 'staff', c);
  check('2d. facePressed: a thumb only (true), never a truthy stand-in', facePressed(true) === '1' && facePressed(false) === null && facePressed(1) === null && facePressed('1') === null);
}
/* 3 */
{
  const a = F({ harvest: true, node: { alive: false, respawnAt: NOW + 5000 }, skill: 'woodcutting' });
  check('3a. the tree cut down: the staff\'s own picture, no tool flag', a.ricon === 'w-staff' && a.tool === null && a.weapon === 'staff', a);
  const b = F({ harvest: true, node: { alive: true, respawnAt: NOW + 1 }, skill: 'woodcutting' });
  check('3b. alive but waiting to come back: the weapon', b.ricon === 'w-staff' && b.tool === null, b);
  const b2 = F({ harvest: true, node: { alive: true, respawnAt: NOW }, skill: 'woodcutting' });
  check('3c. back at its time (respawnAt == now): the tool again', b2.ricon === 'woodcutting' && b2.tool === '1', b2);
  const c = F({ harvest: false, node: tree, skill: null });
  check('3d. out of reach (or a monster near: no harvest gate): the weapon', c.ricon === 'w-staff' && c.tool === null, c);
  const d = F({ act: 'door' });
  check('3e. a tap\'s act (a door) as before, no tool flag', d.ricon === 'door' && d.tool === null, d);
  const e = F({ harvest: true, node: tree, skill: null });
  check('3f. a node with no skill\'s picture: the weapon, never an empty picture', e.ricon === 'w-staff' && e.tool === null, e);
  check('3g. nodeUp: alive and not waiting', nodeUp(tree, NOW) && !nodeUp(null, NOW) && !nodeUp({ alive: false }, NOW) && !nodeUp({ alive: true, respawnAt: NOW + 1 }, NOW) && nodeUp({ alive: true, respawnAt: NOW - 1 }, NOW));
  const f = F({ weapon: null, slot: undefined });
  check('3h. nothing in hand: the plain melee key and the sword\'s face', f.ricon === 'melee' && f.weapon === 'sword', f);
}
/* 4 */
{
  const moments = [
    {}, { harvest: true, node: tree, skill: 'woodcutting' }, { harvest: true, node: tree, skill: 'woodcutting', thumb: true },
    { ex: true, thumb: true }, { ex: true }, { harvest: true, node: { alive: false }, skill: 'woodcutting' },
  ];
  const bad = [];
  for (const [slot, weapon, face] of [['staff', 'w-staff', 'staff'], ['ranged', 'w-bow', 'bow'], ['staff', 'staff', 'staff'], ['ranged', 'ranged', 'bow']]) {
    for (const m of moments) {
      const r = F(Object.assign({ slot, weapon }, m));
      if (r.weapon !== face || /sword|melee/.test(r.ricon)) bad.push({ slot, m, r });
    }
  }
  check('4a. never the sword with a staff or a bow in hand, before, during or after a harvest (' + 4 * moments.length + ' moments)', bad.length === 0, bad);
  check('4b. weaponFaceOf: the three slots, anything else the sword', weaponFaceOf('melee') === 'sword' && weaponFaceOf('ranged') === 'bow' && weaponFaceOf('staff') === 'staff' && weaponFaceOf('__proto__') === 'sword' && weaponFaceOf(undefined) === 'sword');
}
/* 5 */
{
  const a = F({ on: false, harvest: true, node: tree, skill: 'woodcutting', thumb: true });
  const b = F({ on: false, ex: true });
  check('5a. ?toolface=0: no weapon face, no tool flag; the picture and the press as ever',
    a.weapon === null && a.tool === null && a.ricon === 'woodcutting' && a.pressed === '1' && b.weapon === null && b.tool === null && b.ricon === 'none', { a, b });
  check('5b. the rule is on unless told off (on undefined)', gatherFace({ ex: true, slot: 'staff' }).tool === '1');
}
/* 6 */
{
  const attrs = new Map();
  let writes = 0;
  const el = {
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => { writes++; attrs.set(k, String(v)); },
    removeAttribute: (k) => { writes++; attrs.delete(k); },
  };
  const f1 = F({ harvest: true, node: tree, skill: 'woodcutting' });
  const w1 = gatherFaceStamp(el, f1);
  const n1 = writes;
  const w2 = gatherFaceStamp(el, f1);
  check('6a. stamped once, then nothing on the same face', w1 === true && n1 === 2 && w2 === false && writes === 2 && attrs.get('data-rweapon') === 'staff' && attrs.get('data-rtool') === '1', { n1, writes });
  const w3 = gatherFaceStamp(el, F({}));
  check('6b. the tool gone: data-rtool taken off, the weapon kept', w3 === true && !attrs.has('data-rtool') && attrs.get('data-rweapon') === 'staff' && writes === 3, { writes });
  check('6c. no element, no face, a thing that is not an element: nothing, no throw', gatherFaceStamp(null, f1) === false && gatherFaceStamp(el, null) === false && gatherFaceStamp({}, f1) === false);
}
/* 7 */
{
  let bt = '';   /* found by system (tests-by-system): the screen that stamps Attack's face */
  for (const [, text] of readSystem('ui', { only: /\.jsx$/ })) if (text.includes('gatherFaceStamp(_rdI, _gf)')) bt = text;
  check('7a. BroTown asks the rule for data-ricon (gatherFace ... _icWant = _gf.ricon) and stamps it (gatherFaceStamp)',
    /var _gf = gatherFace\(\{ on: !sw\('toolface'\), ex: !!_ex, harvest: !!_harvestCtx, node: S\._nearNode,/.test(bt) && /var _icWant = _gf\.ricon;/.test(bt) && /gatherFaceStamp\(_rdI, _gf\);/.test(bt));
  check('7b. ...and data-pressed through facePressed (a thumb)', /var _prWant = facePressed\(!!rJoyActive\.current\);/.test(bt));
  const css = read('src/styles/game.css');
  const well = css.split('\n').filter((l) => /\[data-pic="socket"\]\)?\{display:(block|none)\}/.test(l) && /\.bt-rjoy-base\[data-pad\]/.test(l));
  check('7c. game.css: the empty well\'s two rules never under data-rtool', well.length === 2 && well.every((l) => l.indexOf(':not([data-rtool])') > 0), well);
  check('7d. game.css: under data-rtool the weapon in hand\'s face (sword on, bow, staff) and the cap',
    /\.bt-rjoy-base\[data-pad\]\[data-rtool\] \.bt-pad-face>img\{display:none\}/.test(css)
    && /\[data-rtool\]\[data-rweapon="sword"\] \.bt-pad-face>img\[data-pic="on"\]/.test(css)
    && /\[data-rtool\]\[data-rweapon="bow"\] \.bt-pad-face>img\[data-pic="bow"\]/.test(css)
    && /\[data-rtool\]\[data-rweapon="staff"\] \.bt-pad-face>img\[data-pic="staff"\]\{display:block\}/.test(css)
    && /\.bt-rjoy-base\[data-pad\]\[data-rtool\] \.bt-pad-cap\{display:block\}/.test(css) && /\.bt-pad-cap\{display:none;/.test(css));
  const cs = read('src/ui/panels/controlSkin.jsx');
  check('7e. the cap is drawn in Attack\'s face (controlSkin PadSkin)', /attack \? React\.createElement\('span', \{ className: 'bt-pad-cap'/.test(cs));
  const sw = read('tools/guards/lib/switches.mjs');
  check('7f. ?toolface has its row in the switch table, thrown by =0', /name: '\?toolface', side: 'page'[^\n]*thrown: '=0'/.test(sw));
}

console.log('\n' + passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);

/* ═══ v2.3.7191 (card PERF PR 12): THE FIST'S HOLE IS DRAWN AGAIN AFTER IT IS EMPTIED ═══
 *
 * A two-handed weapon's handle is masked by a hole the shape of the fist, so
 * the hand rests OVER the grip (v2.3.2911, the owner's ask).  v2.3.7180
 * cached the hole's drawing by its inputs (src/rendering/textFill.js
 * drawGripHoleCached) -- but the hole has a second writer: clearGripHole
 * (src/rendering/leaves/entity-combat.js) empties it whenever the mask comes
 * off (a swing, a raised shield, a turn away).  The cache's key was left
 * standing, so the hole wanted again with the same inputs (a bro who stands
 * and fights: the stand pose is one frame a facing) was never drawn again:
 * the weapon masked by nothing, the handle over the fist from the second
 * swing on.  No test read the hole's contents.
 *
 *   1. draw, the mask comes off (the game's own clearGripHole, read from its
 *      file), draw again with the same inputs: the hole has its shapes (RED
 *      on v2.3.7180: none).
 *   2. the saving is kept: the same inputs with no clear between draw nothing
 *      again.
 *   3. the circle (no fist picture) the same way.
 *   4. the text: clearGripHole empties the hole and tells the cache in the
 *      same statement; nothing else under src/rendering empties it.
 * Break proofs (tried by hand, 2026-12-07): forgetGripHole's two lines out,
 * or its call out of clearGripHole -> 1, 3 (and 4) red; the key's test out
 * of drawGripHoleCached -> 2 red.
 *
 * Pure node: a counting stand-in for the Graphics; textFill.js has no
 * imports, and clearGripHole is run from its source (its file imports the
 * renderer). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as TF from '../../src/rendering/textFill.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 400))); }
}

/* a Graphics that counts what is in it */
const gfx = () => ({
  shapes: 0, clears: 0, visible: true, destroyed: false,
  clear() { this.shapes = 0; this.clears++; return this; },
  rect() { this.shapes++; return this; },
  circle() { this.shapes++; return this; },
  fill() { return this; },
});

/* the game's own clearGripHole, from its file */
const leaf = readFileSync(join(ROOT, 'src/rendering/leaves/entity-combat.js'), 'utf8');
const from = leaf.indexOf('export function clearGripHole(spr) {');
const to = leaf.indexOf('export const SELF_DEATH_HOLD_MS');
const body = from >= 0 && to > from ? leaf.slice(from, to).replace('export function', 'return function') : '';
const clearGripHole = body ? new Function('forgetGripHole', body)(TF.forgetGripHole || (() => {})) : null;
check('0 clearGripHole is read from its file', typeof clearGripHole === 'function');

/* a stand pose's fist: pairs of x, y cells (the form of fistMasks.js's frames) */
const FIST = [0, 0, 1, 0, 2, 0, 0, 1, 1, 1, 2, 1, 1, 2];
const draw = (hole, fr) => TF.drawGripHoleCached(hole, 40, 52, fr, 2, false, 1.5, 4.2, false);

/* ── 1. the mask comes off and goes back on ── */
{
  const hole = gfx();
  const spr = { _gripHoleOn: true, _gripHoleGfx: hole, mask: hole };
  draw(hole, FIST);
  const drawn = hole.shapes;
  clearGripHole(spr);
  const emptied = hole.shapes === 0 && hole.visible === false && spr.mask === null && spr._gripHoleOn === false;
  hole.visible = true;
  draw(hole, FIST);
  check('1a a swing ends and the hole is wanted again, same hand, same frame: it has its shapes (RED on v2.3.7180: an empty mask, the handle over the fist)',
    drawn === FIST.length / 2 && emptied && hole.shapes === drawn, { drawn, emptied, after: hole.shapes });
  /* and again: every swing, not only the first */
  clearGripHole(Object.assign(spr, { _gripHoleOn: true, mask: hole }));
  hole.visible = true;
  draw(hole, FIST);
  check('1b ...and after the next swing too', hole.shapes === drawn, { after: hole.shapes });
}

/* ── 2. the saving ── */
{
  const hole = gfx();
  draw(hole, FIST);
  const clears = hole.clears;
  draw(hole, FIST); draw(hole, FIST);
  check('2a the same inputs, nothing emptied between: not drawn again', hole.clears === clears && hole.shapes === FIST.length / 2, { clears: hole.clears });
  const other = FIST.slice(); other[0] = 3;
  draw(hole, other);
  check('2b another frame of the fist: drawn again', hole.clears === clears + 1 && hole.shapes === other.length / 2, { clears: hole.clears });
}

/* ── 3. the circle ── */
{
  const hole = gfx();
  const spr = { _gripHoleOn: true, _gripHoleGfx: hole, mask: hole };
  draw(hole, null);
  const drawn = hole.shapes;
  clearGripHole(spr);
  draw(hole, null);
  check('3a a facing with no fist picture (the circle): the same', drawn === 1 && hole.shapes === 1, { drawn, after: hole.shapes });
}

/* ── 4. the text ── */
{
  const stmt = /hole\.clear\(\);[^\n}]*forgetGripHole\(hole\);/.test(body);
  check('4a clearGripHole empties the hole and tells the cache in one statement', stmt);
  /* nothing else under src/rendering empties a grip hole */
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(n)) files.push(p); } };
  walk(join(ROOT, 'src/rendering'));
  const writers = [];
  for (const f of files) {
    const t = readFileSync(f, 'utf8');
    if (/_gripHoleGfx\b[^;\n]*\.clear\(\)|\bhole\.clear\(\)/.test(t)) writers.push(f.slice(ROOT.length + 1));
  }
  writers.sort();
  check('4b the hole has two writers and no third (a third tells the cache too)',
    writers.join(',') === 'src/rendering/leaves/entity-combat.js,src/rendering/textFill.js', writers);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all grip-hole checks passed');

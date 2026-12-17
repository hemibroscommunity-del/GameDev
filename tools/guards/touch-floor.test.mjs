/* ═══ v2.3.7380: THE TOUCH FLOOR (card TCH) ═══
 *
 * src/game/touchFloor.js is the floor the menu review's small targets are
 * raised to (the owner, 2026-12-16: "I want you to begin building this out").
 * This suite tests what it does, on the review's own numbers; the phone test
 * mp-cctouch measures the creator against it on six screens.
 *
 *   1  which kind of screen: an upright phone, a sideways phone, a tablet
 *      (a short side of 600 or more, either way round), a computer (a mouse);
 *   2  the floors: every named target has one on every touch screen, none on
 *      a computer, and a sideways phone's is never above an upright one's,
 *      nor an upright one's above a tablet's;
 *   3  what a box is short of: the review's 22 px ink cell is short upright
 *      and sideways and on a tablet, 36 is not (half a pixel of rounding
 *      forgiven); a ROW's floor holds its height only (Default 87 x 22 short,
 *      120 x 36 not), a CELL's both sides (a 28 x 40 shoe pattern short,
 *      52 x 40 not);
 *   4  the shared area of two boxes: the review's die inside the name field
 *      (50 x 50 in 161 x 56: all of it), two boxes that only touch (none);
 *   5  every target the phone test names is one this file knows.
 *
 * Plants (each must turn its own check red):
 *   F1 a tablet told apart by width alone (a sideways iPad a sideways phone): 1
 *   F2 the cell's floor holding its height only (a 22-wide, 36-tall cell met): 3
 *   F3 touching boxes counted as overlapping (<= for <): 4
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLOOR, TARGETS, touchView, floorFor, shortOf, overlapArea } from '../../src/game/touchFloor.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
function check(name, ok, detail) {
  if (ok) console.log('  ok   ' + name);
  else { failed++; console.log('  FAIL ' + name + (detail ? '  (' + detail + ')' : '')); }
}

const C = {
  one(TV) {
    const bad = [];
    const want = [
      [390, 844, true, 'phone'], [320, 568, true, 'phone'], [390, 664, true, 'phone'],
      [844, 390, true, 'sideways'], [667, 375, true, 'sideways'], [932, 430, true, 'sideways'],
      [820, 1180, true, 'tablet'], [1024, 768, true, 'tablet'], [1180, 820, true, 'tablet'],
      [1440, 900, false, 'computer'], [390, 844, false, 'computer'],
    ];
    for (const [w, h, coarse, v] of want) {
      const got = TV({ w, h, coarse });
      if (got !== v) bad.push(`${w}x${h}${coarse ? '' : ' mouse'}: ${got}, want ${v}`);
    }
    return bad;
  },
  two() {
    const bad = [];
    for (const [name, t] of Object.entries(TARGETS)) {
      for (const v of ['phone', 'sideways', 'tablet']) {
        const n = floorFor(name, v);
        if (!(typeof n === 'number' && n >= FLOOR.sideways && n <= FLOOR.costly)) bad.push(`${name} ${v}: ${n}`);
      }
      if (floorFor(name, 'computer') !== null) bad.push(`${name} has a floor on a computer`);
      if (!(t.sideways <= t.phone && t.phone <= t.tablet)) bad.push(`${name}: sideways ${t.sideways}, upright ${t.phone}, tablet ${t.tablet}`);
      if (t.axis !== 'both' && t.axis !== 'h') bad.push(`${name}: axis ${t.axis}`);
    }
    if (floorFor('creator.nobody', 'phone') !== null) bad.push('an unknown target has a floor');
    return bad;
  },
  three(SO) {
    const bad = [];
    const cell = (w, h) => ({ x: 0, y: 0, w, h });
    for (const v of ['phone', 'sideways', 'tablet']) {
      if (!SO('creator.inkCell', v, cell(22, 22))) bad.push(`the review's 22 px ink cell met the floor ${v}`);
    }
    if (SO('creator.inkCell', 'phone', cell(36, 36))) bad.push('36 short upright');
    if (SO('creator.inkCell', 'phone', cell(35.6, 35.6))) bad.push('35.6 (a 36 rounded) short upright');
    if (!SO('creator.inkCell', 'phone', cell(35.4, 36))) bad.push('35.4 wide met 36');
    if (SO('creator.inkCell', 'sideways', cell(32, 32))) bad.push('32 short sideways');
    if (!SO('creator.inkCell', 'tablet', cell(36, 36))) bad.push('36 met the tablet\'s 44');
    if (!SO('creator.inkCell', 'phone', cell(22, 36))) bad.push('a 22-wide cell met the floor (a cell holds both sides)');
    if (!SO('creator.default', 'phone', cell(87, 22))) bad.push('the review\'s 87 x 22 Default met the floor');
    if (SO('creator.default', 'phone', cell(120, 36))) bad.push('a 120 x 36 Default short');
    /* v2.3.7380 (the audit of PR #2677): a pattern is a CELL -- five across
       at 28 x 40 were no wider than before; three a row are ~52 x 40 */
    if (!SO('creator.pattern', 'phone', cell(28, 40))) bad.push('a 28 x 40 shoe pattern met the floor (a cell holds both sides)');
    if (SO('creator.pattern', 'phone', cell(52, 40))) bad.push('a 52 x 40 shoe pattern short');
    if (SO('creator.pattern', 'sideways', cell(32, 32))) bad.push('a 32 x 32 shoe pattern short sideways');
    if (!SO('creator.pattern', 'sideways', cell(23, 32))) bad.push('a 23 x 32 shoe pattern (three across a 667 card) met the floor');
    if (!SO('creator.pattern', 'phone', cell(28, 28))) bad.push('the review\'s 28 px pattern met 40');
    if (SO('creator.inkCell', 'computer', cell(22, 22))) bad.push('a computer has a floor');
    const s = SO('creator.inkCell', 'phone', cell(22, 22));
    if (!s || s.need !== 36 || s.w !== 22) bad.push('what it is short of: ' + JSON.stringify(s));
    return bad;
  },
  four(OA) {
    const bad = [];
    const input = { x: 50, y: 50, w: 161, h: 56 };
    const die = { x: 50 + 161 - 2 - 50, y: 53, w: 50, h: 50 };
    if (OA(input, die) !== 2500) bad.push('the die inside the field: ' + OA(input, die));
    const field = { x: 50, y: 50, w: 107, h: 56 };
    const col = { x: 157, y: 53, w: 50, h: 50 };
    if (OA(field, col) !== 0) bad.push('a field ending where the die begins: ' + OA(field, col));
    if (OA({ x: 0, y: 0, w: 44, h: 44 }, { x: 0, y: 44, w: 44, h: 44 }) !== 0) bad.push('boxes touching top to bottom overlap');
    if (OA({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }) !== 25) bad.push('a corner overlap');
    if (OA(null, die) !== 0) bad.push('no box');
    return bad;
  },
};

check('1  which kind of screen (upright, sideways, tablet, computer)', C.one(touchView).length === 0, C.one(touchView).join('; '));
check('2  every target has a floor on every touch screen, none on a computer, in order', C.two().length === 0, C.two().join('; '));
check('3  what a box is short of (a cell both sides, a row its height)', C.three(shortOf).length === 0, C.three(shortOf).join('; '));
check('4  the area two boxes share (the die in the field; touching is none)', C.four(overlapArea).length === 0, C.four(overlapArea).join('; '));

/* ── 5. the phone test names only targets this file knows ── */
{
  const src = fs.readFileSync(path.join(ROOT, 'tools/qa/mp/mp-cctouch.mjs'), 'utf8');
  const named = [...src.matchAll(/shortOf\('([^']+)'/g)].map((m) => m[1]);
  const unknown = named.filter((n) => !TARGETS[n]);
  check(`5  every target mp-cctouch measures is a known one (${named.length} named)`, named.length >= 5 && unknown.length === 0, unknown.join(', '));
}

/* ── the plants ── */
{
  const byWidth = ({ w, h, coarse }) => !coarse ? 'computer' : (w >= 600 && h > w ? 'tablet' : (w > h ? 'sideways' : 'phone'));
  check('plant F1 a tablet told apart by width alone: turns 1 red', C.one(byWidth).length > 0);
  const heightOnly = (t, v, box) => { const need = floorFor(t, v); return (need != null && box.h < need - 0.5) ? { need } : null; };
  check('plant F2 a cell\'s floor holding its height only: turns 3 red', C.three(heightOnly).length > 0);
  const touchCounts = (a, b) => {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return (w >= 0 && h >= 0) ? Math.max(w * h, 1) : 0;
  };
  check('plant F3 touching boxes counted as overlapping: turns 4 red', C.four((a, b) => (a && b ? touchCounts(a, b) : 0)).length > 0);
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks pass');
process.exit(failed ? 1 : 0);

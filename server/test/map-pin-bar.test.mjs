/* ═══ v2.3.7400: THE WORLD MAP'S PIN HEADER AND ITS ZOOM RAIL (card PIN; src/game/mapPinBar.js) ═══
 *
 * The 2026-12-15 menu review, screens 176 to 178: on a sideways phone the map's "Remove red" sat on its
 * "Zoom in" (31 x 43 px).  The rules, played on the module:
 *
 *   1. the switch: on unless `?pinbar=0`;
 *   2. what the header shows: nothing with no pin; a removal a pin, blue first, each its own colour;
 *      replacing (both up), Blue, Red and Cancel in their place; a replace with a pin missing is no replace;
 *   3. where it goes: beside the title on a header INLINE_MIN wide, in the title's place on a sideways frame
 *      (short: the colour's word, the row's label), a row under it on an upright phone's 312 px frame, the
 *      row kept with no pin up (the audit: the first drop shrank the map under the finger);
 *   4. the audit's fixes: the ✕'s "Esc" cap keeps CAP_ROOM on a computer; a removal is ignored for
 *      SETTLE_MS after the header changed (a double tap on Blue, Red or Cancel removed a pin);
 *   5. the rail: three 46 px buttons up from the bottom right; it stands whole on the measured sideways map
 *      (~173 px) and on an upright map under a row (~203 px); on a 667 x 375 phone's ~161 px map its gap
 *      narrows so it still does; the review's old layout, measured with the module's own overlap, is the
 *      31 x 43 px it found, and a header chip is clear of the rail;
 *   6. the page wires it (WorldMapOverlay.jsx): the switch read, the chips only in the header under it, the
 *      old chips and card only under ?pinbar=0, Cancel's data-esc after the ✕ (Esc presses the last in front),
 *      the choice's focus; the switch has its row; the words are in the table.
 *
 * Imports the client module only (no worker code).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PIN_BAR, pinBarOn, pinBarItems, pinBarPlace, pinBarKeepsRow, sideShort, capGap, settled, railBox, railFits, railGap, overlap } from '../../src/game/mapPinBar.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let passes = 0, failures = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { failures++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}
const acts = (r) => r.items.map((i) => i.act + (i.color ? ':' + i.color : '')).join(',');

console.log('1. the switch');
check('1a. on by default', pinBarOn(false) === true && pinBarOn(undefined) === true);
check('1b. ?pinbar=0 turns it off', pinBarOn(true) === false);

console.log('2. what the header shows');
const none = pinBarItems([], false);
check('2a. no pin up: nothing', none.kind === 'none' && none.items.length === 0, none);
const one = pinBarItems(['red'], false);
check('2b. one pin: its removal', one.kind === 'remove' && acts(one) === 'remove:red', one);
const two = pinBarItems(['blue', 'red'], false);
check('2c. two pins: a removal each, blue first', two.kind === 'remove' && acts(two) === 'remove:blue,remove:red', two);
const rep = pinBarItems(['blue', 'red'], true);
check('2d. replacing: Blue, Red and Cancel in their place (no removal left)', rep.kind === 'replace' && acts(rep) === 'pick:blue,pick:red,cancel', rep);
const half = pinBarItems(['blue'], true);
check('2e. a replace with a pin missing is no replace (its removal stays)', half.kind === 'remove' && acts(half) === 'remove:blue', half);
check('2f. nonsense in the list is dropped', acts(pinBarItems(['blue', '', null, 3], false)) === 'remove:blue');
check('2g. the slots asked for are the choices', acts(pinBarItems(['red', 'blue'], true, ['red', 'blue'])) === 'pick:red,pick:blue,cancel');

console.log('3. where it goes');
check('3a. an upright phone\'s frame (312): a row under the title', pinBarPlace(312, false) === 'row');
check('3b. the whole screen of an upright phone (390, ?mapframe=0): a row', pinBarPlace(390, false) === 'row');
check('3c. a sideways frame (its old width, ~297 to ~315): in the title\'s place, whatever its width', pinBarPlace(297, true) === 'title' && pinBarPlace(315, true) === 'title' && pinBarPlace(900, true) === 'title');
check('3d. a tablet\'s frame (656) and a computer\'s window: beside the title', pinBarPlace(656, false) === 'inline' && pinBarPlace(1440, false) === 'inline');
check('3e. not yet measured: a row (never a guess that crowds the title)', pinBarPlace(null, false) === 'row');
check('3f. the line is INLINE_MIN', pinBarPlace(PIN_BAR.INLINE_MIN, false) === 'inline' && pinBarPlace(PIN_BAR.INLINE_MIN - 1, false) === 'row');

check('3g. only the title\'s place is short (the colour\'s word); a row or beside the title keeps "Remove blue"', sideShort('title') && !sideShort('row') && !sideShort('inline') && !sideShort(null));
check('3h. upright the row is kept with no pin up (the hint in it), so a first drop never resizes the map; nowhere else', pinBarKeepsRow('row') && !pinBarKeepsRow('inline') && !pinBarKeepsRow('title') && !pinBarKeepsRow(null));

console.log('4. the audit\'s fixes: the Esc cap\'s room, the double tap');
check('4a. a computer (a mouse) beside the title: CAP_ROOM (>= 30 px) between the last chip and the ✕', capGap(true, 'inline') === PIN_BAR.CAP_ROOM && PIN_BAR.CAP_ROOM >= 30);
check('4b. a phone (no cap), or a row of its own: the header\'s gap', capGap(false, 'inline') === PIN_BAR.HEAD_GAP && capGap(false, 'title') === PIN_BAR.HEAD_GAP && capGap(true, 'row') === PIN_BAR.HEAD_GAP);
check('4c. a removal within SETTLE_MS of a change (Blue, Red, Cancel, a removal, a drop) is ignored: a double tap', !settled(1000, 1000) && !settled(1000, 1150) && !settled(1000, 1000 + PIN_BAR.SETTLE_MS - 1));
check('4d. ...after it, a removal counts; never changed (-Infinity), it counts', settled(1000, 1000 + PIN_BAR.SETTLE_MS) && settled(1000, 5000) && settled(-Infinity, 0));
check('4e. SETTLE_MS is about half a second: longer than a double tap (~300 ms), shorter than a deliberate second press', PIN_BAR.SETTLE_MS >= 350 && PIN_BAR.SETTLE_MS <= 600);
check('4f. a clock that ran backwards, or no clock, never locks the removals', settled(5000, 1000) && settled(NaN, 1000) && settled(1000, undefined));

console.log('5. the rail');
const rs = railBox(313, 173, true);
check('5a. three 46 px buttons up from the bottom right (8 px in the frame)', rs.w === 46 && rs.h === 3 * 46 + 2 * 8 && rs.left === 313 - 8 - 46 && rs.top === 173 - 8 - rs.h, rs);
check('5b. it stands whole on the sideways map the review measured (~173 px tall)', railFits(173, true));
check('5c. ...and on an upright frame\'s map under a header row (312 - 108 = ~203 px)', railFits(312 - 58 - PIN_BAR.ROW_H, true));
check('5d. ...but not on a sideways map a header row would leave (173 - ROW_H): why sideways is never a row', !railFits(173 - PIN_BAR.ROW_H, true));
check('5d2. a 667 x 375 phone\'s map (160.6 px): 8 apart it pokes out (the audit: 1.4 px into the header\'s border); railGap narrows it so it stands whole',
  !railFits(160.6, true) && railGap(160.6, true) < PIN_BAR.RAIL_GAP && railGap(160.6, true) >= PIN_BAR.RAIL_GAP_MIN && railFits(160.6, true, railGap(160.6, true)), railGap(160.6, true));
check('5d3. where it fits, or not yet measured, the gap is RAIL_GAP; never under RAIL_GAP_MIN', railGap(173, true) === PIN_BAR.RAIL_GAP && railGap(null, true) === PIN_BAR.RAIL_GAP && railGap(100, true) === PIN_BAR.RAIL_GAP_MIN);
check('5e. a computer\'s window: 12 px in', railBox(1000, 800, false).left === 1000 - 12 - 46);
/* the old layout the review measured: chips centred at the top of a 314 x 173 map (two of ~130 px, 8 apart: the review measured 127 to 134),
   the column at the bottom right: its "Remove red" over "Zoom in" */
const W0 = 314, H0 = 173, rail0 = railBox(W0, H0, true);
const zoomIn0 = { left: rail0.left, top: rail0.top, w: 46, h: 46 };
const red0 = { left: W0 / 2 + 4, top: 10, w: 130, h: 44 };
const o0 = overlap(red0, zoomIn0);
check('5f. the old layout, measured with overlap(): "Remove red" over "Zoom in" by about the review\'s 31 x 43 px', Math.abs(o0.w - 31) <= 3 && Math.abs(o0.h - 43) <= 3, o0);
check('5g. overlap() of boxes apart is none, and takes either box form', overlap({ left: 0, top: 0, w: 10, h: 10 }, { x: 10, y: 0, width: 5, height: 5 }).w === 0
  && overlap({ x: 0, y: 0, width: 10, height: 10 }, { left: 5, top: 5, w: 10, h: 10 }).w === 5);
/* now: the header is above the map, so a chip's box ends where the map begins (y < 0 in the map's px) */
const chipNow = { left: W0 / 2 + 4, top: -50, w: 134, h: 44 };
check('5h. a header chip (above the map) is clear of every rail button', [0, 1, 2].every((i) => overlap(chipNow, { left: rail0.left, top: rail0.top + i * 54, w: 46, h: 46 }).w === 0));

console.log('6. the page wires it');
const src = fs.readFileSync(path.join(REPO, 'src/ui/WorldMapOverlay.jsx'), 'utf8');
check('6a. the switch read, with the pins\' own', /const bar = pinBarOn\(sw\('pinbar'\)\) && mapPinsOn\(\);/.test(src));
check('6b. the header\'s chips from the module, placed by it', /pinBarItems\(upList, asking, PIN_SLOTS\)/.test(src) && /pinBarPlace\(cvBox \? cvBox\.ow : /.test(src) && /\{pinBar\}\s*\n\s*\{hintInHead \? \(/.test(src));
check('6c. the old chips and the replace card only under ?pinbar=0', /upList\.length \? \(bar \? null : \(/.test(src) && /replaceAt && mapPinsOn\(\) && !bar \? <PinReplaceCard/.test(src));
check('6d. Cancel wears data-esc and comes after the map\'s ✕ in the page (Esc presses the last in front), the ✕ losing its Esc mark while it asks',
  src.indexOf('data-world-map-close=""') < src.lastIndexOf('{pinBar}') && /data-pin-replace-cancel="" [^\n]*\n\s*data-esc="" data-key="Esc"/.test(src) && /data-esc="" data-key=\{asking \? undefined : 'Esc'\}/.test(src));
check('6e. the choice takes the focus on a computer and gives it back to the map', /if \(!fineInput\(\)\) return;/.test(src) && /pickRef\.current\.focus\(/.test(src) && /cvRef\.current\.focus\(/.test(src) && /tabIndex=\{bar \? -1 : undefined\}/.test(src));
check('6f. the rail is the zoom column, at the module\'s edge', /data-world-map-rail="" style=\{\{ position: 'absolute', right: fr \? PIN_BAR\.RAIL_EDGE : PIN_BAR\.RAIL_EDGE_FULL/.test(src));
check('6g. the sideways frame keeps its old width (no minWidth of the draft\'s), the frame\'s own style', !/minWidth: frameMinW/.test(src) && /style=\{fr \? fr\.frame : \{/.test(src));
check('6k. sideways the buttons take the title\'s place (the label where it fits); upright the kept row holds the hint, the map\'s own hint stepping aside',
  /\{short \? \(\s*\n[^\n]*\n[^\n]*\n\s*<div data-world-map-pinlabel=""/.test(src) && /const hintInHead = !!\(pb && pb\.kind === 'none' && pinBarKeepsRow\(place\)\);/.test(src) && /\)\) : hintInHead \? null : \(/.test(src));
check('6l. a removal asks settled() first, and every handler that changes the header stamps it, both by the PRESS\'s own time (its timeStamp: a busy phone handles the second tap of a double tap late)',
  /const now = evAt\(e\);\s*\n\s*if \(bar && !settled\(barAt\.current, now\)\) return;/.test(src) && (src.match(/barMoved\(e\);/g) || []).length >= 6
  && /const barMoved = \(e\) => \{ barAt\.current = evAt\(e\); \};/.test(src) && /pickReplace\(k, e\)/.test(src) && /cancelReplace\(e\)/.test(src));
check('6m. the chips keep the cap\'s room on a computer, and the rail\'s gap is railGap of the measured map', /marginRight: capGap\(fineInput\(\), pbAt\) - PIN_BAR\.HEAD_GAP/.test(src) && /gap: railGap\(cvBox \? cvBox\.h : null, !!fr\)/.test(src));
const swt = fs.readFileSync(path.join(REPO, 'tools/guards/lib/switches.mjs'), 'utf8');
check('6h. the switch has its row', /name: '\?pinbar'[^\n]*born: 7400/.test(swt));
const words = fs.readFileSync(path.join(REPO, 'src/data/say/worldMap.js'), 'utf8');
check('6i. its words are in the table', ['worldMap.removeAria', 'worldMap.replaceAsk', 'worldMap.pickAria', 'worldMap.cancel', 'worldMap.cancelAria', 'worldMap.removeLabel'].every((k) => words.includes(`'${k}'`)));
const mod = fs.readFileSync(path.join(REPO, 'src/game/mapPinBar.js'), 'utf8');
check('6j. the module imports nothing', !/^\s*import /m.test(mod));

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) { console.log(failures + ' FAILURE(S)'); process.exit(1); }
console.log('ALL PASS');

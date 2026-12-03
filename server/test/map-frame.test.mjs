/* ═══ v2.3.7100: THE WORLD MAP IN A FRAME ON A PHONE, AND THE TAP THAT BRINGS YOU BACK (card OG part 39; src/game/mapFrame.js) ═══
 *
 * The owner, 2026-12-02: "after rejoining the game the minimap is in expanded mode for some reason. Reduce the
 * size of the expanded minimap frame so it's less disorienting."  The rules, played on the module:
 *
 *   1. the frame is a phone's (no fine pointer) and `?mapframe=0` turns it off;
 *   2. its size: upright a square, four fifths of the column's width at most, four fifths of the area's height
 *      at most; sideways wider than tall (WIDE), never past four fifths of the column; never under MIN;
 *      the backdrop ends at the band (game.css's --sheet-h / --dash-h), clear of the top bar;
 *   3. the minimap's press counts only once the world has been up SETTLE_MS: none while it is down (the
 *      come-back's touch, a loading screen), none in its first moment, and the "up since" stamp holds while
 *      up and drops to 0 the moment it goes down;
 *   4. the page wires it: WorldMapOverlay asks mapFrameOn / frameCss / miniPressOk, a key's click (detail 0)
 *      is never held back, the backdrop closes only a press that began outside the frame, the switch has its
 *      row.
 *
 * Imports the client module only (no worker code).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP_FRAME, MINI_TAP, mapFrameOn, frameCss, worldUpSince, miniPressOk } from '../../src/game/mapFrame.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let passes = 0, failures = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { failures++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}

console.log('1. a phone\'s, unless thrown');
check('1a. a phone: framed', mapFrameOn(false, false) === true);
check('1b. a computer (fine pointer): the whole window', mapFrameOn(true, false) === false);
check('1c. ?mapframe=0: the whole screen', mapFrameOn(false, true) === false);

console.log('2. its size and place');
const up = frameCss(390, 844);
check('2a. upright: a square, four fifths of 390 at most (312), of the area\'s height at most',
  !up.wide && up.frame.aspectRatio === '1 / 1' && up.frame.height === 'min(80%, 312px)' && up.frame.maxWidth === '312px', up.frame);
const side = frameCss(844, 390);
check('2b. sideways: wider than tall (1.35), never past four fifths of the column', side.wide && side.frame.aspectRatio === String(MAP_FRAME.WIDE) && side.frame.maxWidth === '675px', side.frame);
const tiny = frameCss(200, 400);
check('2c. a tiny column: never under MIN, never past the column less 16', tiny.cap === MAP_FRAME.MIN && tiny.frame.maxWidth === '184px', tiny.frame);
check('2d. the backdrop: from the top bar down to the band\'s top (its own CSS height), centring the frame',
  up.backdrop.bottom === 'var(--sheet-h, var(--dash-h, 0px))' && up.backdrop.paddingTop === MAP_FRAME.TOP && up.backdrop.alignItems === 'center' && up.backdrop.justifyContent === 'center');
check('2e. the frame cuts the map to its rounded box', up.frame.overflow === 'hidden' && up.frame.borderRadius > 0);

console.log('3. the minimap\'s press');
check('3a. the world down: never', miniPressOk(0, 1e9) === false);
check('3b. up a moment: not yet', miniPressOk(1000, 1000 + MINI_TAP.SETTLE_MS - 1) === false);
check('3c. up SETTLE_MS: yes', miniPressOk(1000, 1000 + MINI_TAP.SETTLE_MS) === true);
check('3d. the stamp: set when it comes up, held while up, 0 when it goes', worldUpSince(0, true, 500) === 500 && worldUpSince(500, true, 900) === 500 && worldUpSince(500, false, 900) === 0);

console.log('4. the page wires it');
const src = fs.readFileSync(path.join(REPO, 'src/ui/WorldMapOverlay.jsx'), 'utf8');
const swt = fs.readFileSync(path.join(REPO, 'tools/guards/lib/switches.mjs'), 'utf8');
check('4a. the frame asked of the module, the switch read', /mapFrameOn\(fineInput\(\), sw\('mapframe'\)\) \? frameCss\(playVw\(\), playVh\(\)\)/.test(src));
check('4b. the minimap\'s press asks miniPressOk at its press; a key\'s click (detail 0) passes',
  /pressOk\.current = miniPressOk\(upSince\.current, Date\.now\(\)\)/.test(src) && /if \(e && e\.detail !== 0 && !pressOk\.current\) return;/.test(src));
check('4c. the "up since" stamp: in the Wheel, connected, not loading',
  /upSince\.current = worldUpSince\(upSince\.current, on && S\._realtimeStatus === 'connected' && !S\._zoneLoading, Date\.now\(\)\)/.test(src));
check('4d. the backdrop closes only a press that began on it', /outDown\.current = e\.target === e\.currentTarget/.test(src) && /if \(outDown\.current && e\.target === e\.currentTarget\)/.test(src));
check('4e. the ✕ keeps data-esc', /data-world-map-close="" onClick=\{onClose\}\s*\n\s*data-esc=""/.test(src));
check('4f. the switch has its row', /name: '\?mapframe'[^\n]*born: 7100/.test(swt));

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);

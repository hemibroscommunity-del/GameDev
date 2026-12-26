/* ═══ v2.3.6927: THE LEFT STICK LEAVES NO GHOST WHEN THE THUMB STOPS (card OG part 39; src/game/stickShow.js) ═══
 *
 * The owner, 2026-12-02: "the left joystick makes a weird effect after using it then pausing there's an
 * overlay of some kind. Get rid of that effect."  The pressed stick sat at half strength over the
 * controller's resting one for 2 s after every lift.  The rule, played on the module:
 *
 *   1. the clean stick is in force only in the controller, and `?stickclean=0` turns it off;
 *   2. clean: shown under a thumb (and the weapon preview's moment) only -- never by the 2-s tail or a
 *      controls-tour hold;
 *   3. not clean (`?padskin=0`, a computer, the switch): today's four terms, the owner's 2-s rule;
 *   4. clean: full strength engaged AND at rest (the resting picture never shows through); else the
 *      ladder's .92 / .5;
 *   5. the page wires it: BroTown's resolver and both opacity stamps call the module, TouchControls
 *      drops the box's opacity fade in the controller, and the switch has its row.
 *
 * Imports the client module only (no worker code).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stickCleanOn, leftStickShown, leftStickOpacity } from '../../src/game/stickShow.js';
import { findIn, systemNames } from '../../tools/guards/lib/filesOf.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let passes = 0, failures = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { failures++; console.log('  FAIL ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); }
}

console.log('1. in force only in the controller, unless thrown');
check('1a. controller, switch not thrown: clean', stickCleanOn(true, false) === true);
check('1b. controller, ?stickclean=0: not clean', stickCleanOn(true, true) === false);
check('1c. no controller (?padskin=0, a computer): not clean', stickCleanOn(false, false) === false);
check('1d. nothing known: not clean', stickCleanOn(undefined, undefined) === false);

console.log('2. clean: a thumb (or the preview) only');
check('2a. a thumb on it: shown', leftStickShown({ held: true }, true) === true);
check('2b. the thumb lifted a moment ago (the 2-s tail): HIDDEN', leftStickShown({ held: false, recent: true }, true) === false);
check('2c. a controls-tour hold alone: hidden (the resting stick is drawn)', leftStickShown({ coach: true }, true) === false);
check('2d. the weapon preview\'s moment: shown', leftStickShown({ preview: true }, true) === true);
check('2e. nothing: hidden', leftStickShown({}, true) === false && leftStickShown(null, true) === false);

console.log('3. not clean: today\'s rule whole');
for (const k of ['held', 'recent', 'preview', 'coach']) check('3. ' + k + ' alone shows it', leftStickShown({ [k]: true }, false) === true);
check('3. nothing: hidden', leftStickShown({}, false) === false);

console.log('4. its opacity');
check('4a. clean, engaged: 1', leftStickOpacity(true, true) === '1');
check('4b. clean, at rest: 1 (the box is what hides it)', leftStickOpacity(false, true) === '1');
check('4c. not clean: the ladder, .92 engaged, .5 at rest', leftStickOpacity(true, false) === '0.92' && leftStickOpacity(false, false) === '0.5');

console.log('5. the page wires it');
const findAll = (re) => systemNames().flatMap((n) => findIn(n, re));
const tc = fs.readFileSync(path.join(REPO, 'src/ui/panels/TouchControls.jsx'), 'utf8');
const pad = fs.readFileSync(path.join(REPO, 'src/ui/panels/padSpot.js'), 'utf8');
const swt = fs.readFileSync(path.join(REPO, 'tools/guards/lib/switches.mjs'), 'utf8');
check('5a. the resolver asks leftStickShown with the clean read', findAll(/var _lOn = (?:_freeTouch \? false : )?leftStickShown\(\{/).length === 1 && findAll(/preview: \(S\._lJoyPreviewUntil \|\| 0\) > _now2, coach: discHeld\('L'\) \}, stickCleanLive\(\)\)/).length === 1);
check('5b. both opacity stamps ask leftStickOpacity (no bare .92 / .5 on the left base)',
  findAll(/base\.style\.opacity = leftStickOpacity\(true, stickCleanLive\(\)\)/).length === 1 && findAll(/joystickRef\.current\.style\.opacity = leftStickOpacity\(false, stickCleanLive\(\)\)/).length === 1
  && findAll(/joystickRef\.current\.style\.opacity = '0\.5'/).length === 0);
check('5c. TouchControls: the box\'s opacity fade gone and the base full in the controller',
  /var clean = !!padL && stickCleanLive\(\)/.test(tc) && /transition: clean \? 'bottom 220ms/.test(tc) && /opacity: clean \? 1 : 0\.5/.test(tc));
check('5d. padSpot reads the switch', /stickCleanOn\(padLive\(\), sw\('stickclean'\)\)/.test(pad));
check('5e. the switch has its row', /name: '\?stickclean'[^\n]*born: 6927/.test(swt));

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);

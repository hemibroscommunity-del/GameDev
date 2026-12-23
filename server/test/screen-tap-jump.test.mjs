/* v2.3.6658. Test Version 2 controller game-screen tap-to-jump rules,
   mode-4 Active Weapon touch & screen-tap isolation, and 3D joystick hardware. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenTapJumpOn, inGameScreenArea, jumpButtonWanted } from '../../src/game/tapJump.js';
import { showAimPost } from '../../src/game/dragAim.js';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(REPO, rel), 'utf8');

// 1. screenTapJumpOn enables screen-tap jump exclusively when the mobile pad is live.
assert.equal(screenTapJumpOn(true), true);
assert.equal(screenTapJumpOn(false), false);
assert.equal(screenTapJumpOn(null), false);
assert.equal(screenTapJumpOn(undefined), false);
assert.equal(screenTapJumpOn(1), false);
assert.equal(jumpButtonWanted(''), true);
assert.equal(jumpButtonWanted('?jumpbtn=0'), false);

// 2. inGameScreenArea: strictly above the controller bar + bottom dashboard sheet.
// Portrait 390x844 with 62px collapsed band and 90px controller bar -> cutoff at y = 692.
assert.equal(inGameScreenArea(100, 844, 62, 90), true);
assert.equal(inGameScreenArea(691.9, 844, 62, 90), true);
assert.equal(inGameScreenArea(692, 844, 62, 90), false, 'top edge of controller bar is not game screen');
assert.equal(inGameScreenArea(740, 844, 62, 90), false, 'inside controller bar is not game screen');
assert.equal(inGameScreenArea(810, 844, 62, 90), false, 'inside dashboard sheet is not game screen');
assert.equal(inGameScreenArea(0, 844, 62, 90), true);
assert.equal(inGameScreenArea(-1, 844, 62, 90), false);
assert.equal(inGameScreenArea(NaN, 844, 62, 90), false);
assert.equal(inGameScreenArea(100, 0, 62, 90), false);
assert.equal(inGameScreenArea(100, 844, -10, -5), true, 'negative sheet/pad clamp safely to 0');

// 3. showAimPost stamps --aim-turn, --joy-x, --joy-y, and --joy-pull for 3D joystick tilt.
function fakeEl(column) {
  const attrs = new Map();
  const styles = new Map();
  if (column) attrs.set('data-column', column);
  return {
    attrs,
    styles,
    hasAttribute: (k) => attrs.has(k),
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
    toggleAttribute: (k, force) => {
      if (force) { attrs.set(k, ''); return true; }
      attrs.delete(k); return false;
    },
    style: {
      setProperty: (k, v) => styles.set(k, String(v)),
      removeProperty: (k) => styles.delete(k),
    },
  };
}

const el = fakeEl('attack');
showAimPost(el, 0, 0.5);
assert.equal(el.attrs.has('data-aim-post'), true);
assert.equal(el.styles.get('--joy-x'), '0.500');
assert.equal(el.styles.get('--joy-y'), '0.000');
assert.equal(el.styles.get('--joy-pull'), '0.500');
assert.equal(el.styles.get('--aim-turn'), -Math.PI / 2 + 'rad');

// Full pull south (Math.PI / 2) -> aim-turn 0rad, joy-x 0, joy-y 1.
showAimPost(el, Math.PI / 2, 1.5);
assert.equal(el.styles.get('--joy-x'), '0.000');
assert.equal(el.styles.get('--joy-y'), '1.000');
assert.equal(el.styles.get('--joy-pull'), '1.000');
assert.equal(el.styles.get('--aim-turn'), '0rad');

// Release clears attribute and all four CSS variables.
showAimPost(el, null);
assert.equal(el.attrs.has('data-aim-post'), false);
assert.equal(el.styles.size, 0);

// Elements without data-column are untouched.
const plain = fakeEl(null);
showAimPost(plain, 0, 1);
assert.equal(plain.attrs.has('data-aim-post'), false);
assert.equal(plain.styles.size, 0);

// 4. UI wiring invariants across controller components and mode-4 touch handling.
const jumpSrc = read('src/ui/panels/JumpButton.jsx');
assert.match(jumpSrc, /screenTapJumpOn\(padLive\(\)\)/, 'JumpButton suppresses itself on Version 2 pad');

assert.ok(findIn('ui', /screenTapJumpOn\(padLive\(\)\) && inGameScreenArea\(/).length >= 1, 'ui guards game screen area');
assert.ok(findIn('ui', /tryScreenTapJump\(/).length >= 1, 'ui routes empty game screen taps to jump');
assert.ok(findIn('ui', /lScreenTap\.id/).length >= 1, 'ui supports second-finger left-screen jump while walking');
assert.ok(findIn('ui', /_rPressable = _tbOn \|\| padLive\(\)/).length >= 1, 'Active Weapon joystick stays touchable on pad in mode 4');
assert.ok(findIn('ui', /if \(twoButtonsLive\(\) \|\| rts\.inScreen\) return;/).length >= 1, 'game-screen taps never activate the Active Weapon joystick in rS');
assert.ok(findIn('ui', /if \(rTapState\.current\.inScreen\)/).length >= 1, 'right-half game-screen taps jump without releasing weapon joystick');
assert.ok(findIn('ui', /rJoyAim\(t\.clientX, t\.clientY, bSwipe\.sx, bSwipe\.sy\)/).length >= 1, 'Bow drags on Active Weapon joystick aim via rJoyAim');

const tcSrc = read('src/ui/panels/TouchControls.jsx');
assert.match(tcSrc, /'data-joystick': stick \? 'move' : undefined/, 'TouchControls marks active move joystick');
assert.match(tcSrc, /'data-joystick': arcA\.pad \? 'weapon' : undefined/, 'TouchControls marks weapon joystick');

const shSrc = read('src/ui/panels/ShieldButton.jsx');
assert.match(shSrc, /'data-joystick': anchor\.pad \? 'shield' : undefined/, 'ShieldButton marks shield joystick');

const phSrc = read('src/ui/panels/PadHousings.jsx');
assert.match(phSrc, /data-joystick="move"/, 'PadHousings draws resting 3D move joystick');
assert.match(phSrc, /data-joystick="shield"/, 'PadHousings draws inactive 3D shield joystick');
assert.match(phSrc, /id="btPadMetal"/, 'PadHousings draws brushed silver-steel housing plate');

const cssSrc = read('src/styles/game.css');
assert.match(cssSrc, /--stalk-tilt:calc\(var\(--joy-x, 0\) \* 34deg\)/, 'raised 3D joystick stalk leans smoothly with horizontal tilt');
assert.match(cssSrc, /pointer-events:inherit;/, 'raised protruding joystick caps pass touches to their joystick handler');

console.log('screen-tap jump, mode-4 touch isolation, and raised 3D joystick checks passed.');

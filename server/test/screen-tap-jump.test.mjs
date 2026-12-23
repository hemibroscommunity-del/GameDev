/* v2.3.6659. Test controllerless mobile touch rules (free-touch gestures,
   swipe base attack, near-player shield placement, free swipe arrow) alongside
   opt-in Version 2 padscreen tap-to-jump and 3D joystick hardware invariants. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenTapJumpOn, touchFreeOn, inGameScreenArea, jumpButtonWanted, FREE_TOUCH, swipeBaseAttack, jumpBufMsFor } from '../../src/game/tapJump.js';
import { shieldNearPlayer } from '../../src/game/skillPosition.js';
import { freeArrowGo } from '../../src/game/freeAttack.js';
import { showAimPost } from '../../src/game/dragAim.js';
import { findIn } from '../../tools/guards/lib/filesOf.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(REPO, rel), 'utf8');

// 1. touchFreeOn & screenTapJumpOn gating.
assert.equal(touchFreeOn(false, false, false), true, 'default mobile touch is controllerless');
assert.equal(touchFreeOn(true, false, false), false, 'opt-in padskin disables controllerless');
assert.equal(touchFreeOn(false, true, false), false, 'desktop mouse is not controllerless touch');
assert.equal(touchFreeOn(false, false, true), false, 'two-button mode is not controllerless');
assert.equal(screenTapJumpOn(true, false), true);
assert.equal(screenTapJumpOn(false, true), true);
assert.equal(screenTapJumpOn(false, false), false);
assert.equal(screenTapJumpOn(null, null), false);
assert.equal(screenTapJumpOn(undefined, undefined), false);
assert.equal(screenTapJumpOn(1, 1), false);
assert.equal(jumpButtonWanted(''), true);
assert.equal(jumpButtonWanted('?jumpbtn=0'), false);

// 2. FREE_TOUCH gesture tolerances are generous enough for real phone thumbs.
assert.ok(FREE_TOUCH.tapSlopPx >= 20 && FREE_TOUCH.tapSlopPx >= FREE_TOUCH.dragStartPx, 'tap slop covers thumb roll');
assert.ok(FREE_TOUCH.holdAttackMs >= 160 && FREE_TOUCH.holdAttackMs <= 260, 'hold attack threshold stays responsive');
assert.ok(FREE_TOUCH.jumpBufMs >= 140, 'landing jump buffer covers JUMP_REST_MS');
assert.ok(FREE_TOUCH.leftDblMs >= 280 && FREE_TOUCH.leftDblDistPx >= 60, 'left double-tap weapon swap is forgiving');
assert.equal(jumpBufMsFor('landing'), FREE_TOUCH.jumpBufMs);
assert.equal(jumpBufMsFor('flip-early'), FREE_TOUCH.jumpBufMs + 120);
assert.equal(jumpBufMsFor('flip-late'), FREE_TOUCH.jumpBufMs + 120);
assert.equal(jumpBufMsFor('swim'), 0);

// 3. swipeBaseAttack lowers any raised shield and queues ONE base attack in the swipe direction.
{
  let dropped = null;
  const S = {
    rpg: { activeSlot: 'melee' },
    currentZone: 'wheel',
    _shieldUp: true,
    _aimAngle: 0,
    _lastAimAngle: 0,
    _facing: 'right',
    _tapAttacks: 0,
  };
  const dropFn = (st, why) => { st._shieldUp = false; dropped = why; };
  const ok = swipeBaseAttack(S, 1000, Math.PI, dropFn);
  assert.equal(ok, true);
  assert.equal(S._shieldUp, false, 'swipe drops raised shield');
  assert.equal(dropped, 'attack');
  assert.equal(S._aimAngle, Math.PI);
  assert.equal(S._tapAtk?.swipe, true);
  assert.equal(S._tapAtk?.ang, Math.PI);
  assert.equal(S._tapAtk?.swordAngle, Math.PI);
  assert.equal(S._specialAttack, undefined, 'swipe never sets special attack');

  // Bow swipe queues a free base arrow even with nothing on the sight line.
  const Sb = {
    rpg: { activeSlot: 'ranged' },
    currentZone: 'wheel',
    _shieldUp: false,
    _tapAttacks: 0,
  };
  assert.equal(swipeBaseAttack(Sb, 2000, -Math.PI / 2, dropFn), true);
  assert.equal(Sb._tapAtk?.swipe, true);
  assert.equal(freeArrowGo(Sb, true), true, 'bow right-side swipe fires a free base arrow');
  assert.equal(freeArrowGo({ rpg: { activeSlot: 'ranged' } }, true), false, 'plain non-swipe tap still obeys mode-4 bow gate');
}

// 4. shieldNearPlayer keeps the standalone Shield button right beside the character and inside safe bounds.
{
  const box = { left: 0, top: 0, width: 390, height: 844, vh: 844 };
  const S = { player: { x: 200, y: 400 }, camera: { x: 0, y: 0 }, _worldScaleX: 1, _worldScaleY: 1 };
  const spot = shieldNearPlayer(S, box, 62, 48);
  assert.ok(spot && spot.x > 200 && spot.x <= 390 - 48 - 8, 'parks to the right of the hero when room permits');
  assert.ok(spot.y >= 98 && spot.y <= 844 - 62 - 48 - 10, 'stays clear of top HUD and bottom dashboard');

  // Near right edge of viewport -> flips cleanly to the left of the hero.
  const SRight = { player: { x: 360, y: 400 }, camera: { x: 0, y: 0 }, _worldScaleX: 1, _worldScaleY: 1 };
  const spotLeft = shieldNearPlayer(SRight, box, 62, 48);
  assert.ok(spotLeft && spotLeft.x < 360 - 48, 'flips left of hero near right edge');

  // Near bottom dashboard -> clamps above reserved band.
  const SBot = { player: { x: 200, y: 820 }, camera: { x: 0, y: 0 }, _worldScaleX: 1, _worldScaleY: 1 };
  const spotBot = shieldNearPlayer(SBot, box, 62, 48);
  assert.ok(spotBot && spotBot.y <= 844 - 62 - 48 - 10, 'clamps above bottom dashboard');
}

// 5. inGameScreenArea: strictly above the controller bar + bottom dashboard sheet (opt-in pad).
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

// 6. showAimPost stamps --aim-turn, --joy-x, --joy-y, and --joy-pull for opt-in 3D joystick tilt.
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
showAimPost(el, null);
assert.equal(el.attrs.has('data-aim-post'), false);
assert.equal(el.styles.size, 0);

// 7. UI wiring invariants for controllerless touch + opt-in pad.
const padSpotSrc = read('src/ui/panels/padSpot.js');
assert.match(padSpotSrc, /swHas\('padskin'\)/, 'controller bar is opt-in via ?padskin=1');
assert.match(padSpotSrc, /export function touchFreeLive\(\)/, 'padSpot exports touchFreeLive');

const jumpSrc = read('src/ui/panels/JumpButton.jsx');
assert.match(jumpSrc, /screenTapJumpOn\(padLive\(\), touchFreeLive\(\)\)/, 'JumpButton suppresses itself on controllerless touch and pad');

const wpillSrc = read('src/ui/panels/WeaponPill.jsx');
assert.match(wpillSrc, /if \(!view \|\| freeTouch\) return null;/, 'WeaponPill hides on controllerless touch while staying on desktop');

const shSrc = read('src/ui/panels/ShieldButton.jsx');
assert.match(shSrc, /'data-shield-near': freeTouch \? '1' : undefined/, 'ShieldButton tags near-player mode');
assert.match(shSrc, /shieldNearPlayer\(/, 'ShieldButton positions near player via shieldNearPlayer');
assert.match(shSrc, /freeTouch \? null : combatShortcut/, 'ShieldButton skips bash shortcut on drag in controllerless mode');

assert.ok(findIn('ui', /handleFreeTouchEnd\(/).length >= 1, 'ui routes controllerless right-half releases to handleFreeTouchEnd');
assert.ok(findIn('ui', /swipeBaseAttack\(/).length >= 1, 'ui fires base attack on right-half swipe');
assert.ok(findIn('ui', /jumpBufUntilRef\.current/).length >= 1, 'ui buffers rapid landing and mid-air flip taps');
assert.ok(findIn('ui', /var _freeTouch = touchFreeLive\(\);/).length >= 1, 'ui hides both floating joystick circles in controllerless mode');

console.log('controllerless touch gestures, near-player shield, swipe base attack, and opt-in pad checks passed.');

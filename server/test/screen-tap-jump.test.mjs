/* v2.3.6659. Test controllerless mobile touch rules (free-touch gestures,
   swipe base attack, near-player shield placement, free swipe arrow) alongside
   opt-in Version 2 padscreen tap-to-jump and 3D joystick hardware invariants. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { screenTapJumpOn, touchFreeOn, inGameScreenArea, jumpButtonWanted, FREE_TOUCH, swipeBaseAttack, jumpBufMsFor, createDownUp, stepDownUp } from '../../src/game/tapJump.js';
import { shieldNearPlayer } from '../../src/game/skillPosition.js';
import { freeArrowGo } from '../../src/game/freeAttack.js';
import { showAimPost, startStroke, traceStroke, isOutwardSpiral } from '../../src/game/dragAim.js';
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
assert.ok(FREE_TOUCH.rightDblMs >= 300 && FREE_TOUCH.rightDblDistPx >= 60, 'right double-tap shield toggle is forgiving');
assert.ok(FREE_TOUCH.downUpDownPx >= 14 && FREE_TOUCH.downUpRisePx >= 18 && FREE_TOUCH.downUpMaxMs >= 400, 'down-up jump swipe thresholds are reachable');
assert.equal(jumpBufMsFor('landing'), FREE_TOUCH.jumpBufMs);
assert.equal(jumpBufMsFor('flip-early'), FREE_TOUCH.jumpBufMs + 120);
assert.equal(jumpBufMsFor('flip-late'), FREE_TOUCH.jumpBufMs + 120);
assert.equal(jumpBufMsFor('swim'), 0);

// 2b. Down-then-up quick vertical jump swipe detector.
{
  const tr = createDownUp(1000);
  assert.equal(stepDownUp(tr, 2, 10, 1040), false, 'small dip does not fire yet');
  assert.equal(stepDownUp(tr, 4, 24, 1080), false, 'downward peak arms reversal');
  assert.equal(stepDownUp(tr, 6, 10, 1120), false, 'partial rise not enough');
  assert.equal(stepDownUp(tr, 5, -6, 1160), true, 'quick down-then-up swipe fires immediately');
  assert.equal(stepDownUp(tr, 5, -20, 1180), false, 'does not double-fire');

  // Plain upward swipe (never went down) -> false.
  const upOnly = createDownUp(2000);
  assert.equal(stepDownUp(upOnly, 0, -20, 2050), false);
  assert.equal(stepDownUp(upOnly, 0, -50, 2100), false);

  // Wide lateral loop (curving spiral, not a vertical down-up) -> false.
  const wide = createDownUp(3000);
  assert.equal(stepDownUp(wide, 10, 22, 3060), false);
  assert.equal(stepDownUp(wide, 48, 12, 3120), false);
  assert.equal(stepDownUp(wide, 45, -10, 3180), false, 'wide horizontal drift rejected');

  // Too slow past downUpMaxMs -> false.
  const slow = createDownUp(4000);
  assert.equal(stepDownUp(slow, 0, 24, 4200), false);
  assert.equal(stepDownUp(slow, 0, -10, 4600), false, 'expired gesture rejected');
}

// 2c. Inward-to-outward spiral detector (both CW and CCW) for sword Whirlwind.
{
  for (const dir of [1, -1]) {
    const g = startStroke(1000);
    for (let i = 1; i <= 24; i++) {
      const a = dir * Math.PI * 2.2 * (i / 24);
      const r = 6 + i * 2.1;
      traceStroke(g, Math.cos(a) * r, Math.sin(a) * r, 1000 + i * 22);
    }
    assert.equal(isOutwardSpiral(g, 1540), true, `outward spiral dir=${dir} triggers whirlwind`);
  }

  // Closed circle returning to landing point -> NOT an outward spiral.
  const circ = startStroke(2000);
  for (let i = 1; i <= 24; i++) {
    const a = Math.PI * 2 * (i / 24);
    const r = 30;
    traceStroke(circ, r - Math.cos(a) * r, Math.sin(a) * r, 2000 + i * 20);
  }
  assert.equal(isOutwardSpiral(circ, 2500), false, 'closed circle back to start is rejected');

  // Back-and-forth scrub -> NOT a spiral.
  const scrub = startStroke(3000);
  for (let i = 1; i <= 12; i++) traceStroke(scrub, (i % 2 ? 1 : -1) * (10 + i * 4), i * 3, 3000 + i * 25);
  assert.equal(isOutwardSpiral(scrub, 3350), false, 'back-and-forth scrub rejected');
}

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

// 4. shieldNearPlayer helper math stays intact.
{
  const box = { left: 0, top: 0, width: 390, height: 844, vh: 844 };
  const S = { player: { x: 200, y: 400 }, camera: { x: 0, y: 0 }, _worldScaleX: 1, _worldScaleY: 1 };
  const spot = shieldNearPlayer(S, box, 62, 48);
  assert.ok(spot && spot.x > 200 && spot.x <= 390 - 48 - 8, 'parks to the right of the hero when room permits');
  assert.ok(spot.y >= 98 && spot.y <= 844 - 62 - 48 - 10, 'stays clear of top HUD and bottom dashboard');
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

// 7. Controllerless touch HUD: Shield/ElementBurst/Charge/QuickEat/Trap/Jump/WeaponPill hidden;
//    Sprint on left; Weapon Special + Tactical (Whirlwind/Pushback/Heal) + Skateboard on right above toolbar.
const padSpotSrc = read('src/ui/panels/padSpot.js');
assert.match(padSpotSrc, /swHas\('padskin'\)/, 'controller bar is opt-in via ?padskin=1');
assert.match(padSpotSrc, /export function touchFreeLive\(\)/, 'padSpot exports touchFreeLive');

assert.match(read('src/ui/mobile/ElementBurstButton.jsx'), /touchFreeLive\(\)/, 'ElementBurstButton hides on controllerless touch');
const shieldSrc = read('src/ui/panels/ShieldButton.jsx');
assert.match(shieldSrc, /if \(touchFreeLive\(\)\) return null;/, 'ShieldButton blockLive hides on controllerless touch');
assert.match(shieldSrc, /!touchFreeLive\(\) && \(live \|\| S\._shieldUp\)/, 'ShieldButton stays hidden even when shield is raised in touchFreeLive');
assert.match(read('src/ui/panels/ChargeButton.jsx'), /if \(!shown \|\| touchFreeLive\(\)\) return null;/, 'ChargeButton hides on controllerless touch');
assert.match(read('src/ui/panels/QuickEatButton.jsx'), /if \(!view \|\| touchFreeLive\(\)\) return null;/, 'QuickEatButton hides on controllerless touch');
assert.match(read('src/ui/panels/TrapButton.jsx'), /if \(!v \|\| touchFreeLive\(\)\) return null;/, 'TrapButton hides on controllerless touch');
assert.match(read('src/ui/panels/JumpButton.jsx'), /screenTapJumpOn\(padLive\(\), touchFreeLive\(\)\)/, 'JumpButton hides on controllerless touch');
assert.match(read('src/ui/panels/WeaponPill.jsx'), /if \(!view \|\| freeTouch\) return null;/, 'WeaponPill hides on controllerless touch');
assert.match(read('src/ui/panels/SprintButton.jsx'), /left:\s*16/, 'SprintButton anchors on the left side in controllerless touch');
assert.match(read('src/ui/panels/SpecialButton.jsx'), /right:\s*16,\s*bottomPx:\s*14/, 'SpecialButton docks bottom-right above dashboard toolbar');
const abilBtnSrc = read('src/ui/panels/AbilityButtons.jsx');
assert.match(abilBtnSrc, /\['whirl',\s*'pushback',\s*'heal'\]/, 'AbilityButtons shows weapon tactical option (no bash button) in controllerless touch');
assert.match(abilBtnSrc, /right:\s*74,\s*bottom:\s*ctlBottom\(14\)/, 'AbilityButtons docks beside SpecialButton above dashboard toolbar');
assert.doesNotMatch(read('src/ui/panels/RideButton.jsx'), /touchFreeLive\(\)\s*\)\s*return null/, 'RideButton (skateboard) stays visible on controllerless touch');

// 8. Controllerless gesture, 3x dodge, PvP tap, tactical abilities & hit-lock wiring invariants.
assert.ok(findIn('ui', /createFreeTouchController\(/).length >= 1, 'ui wires BroTown touch handlers through createFreeTouchController');
assert.ok(findIn('ui', /handleFreeTouchEnd\(/).length >= 1, 'ui routes controllerless right-half releases to handleFreeTouchEnd');
// v2.3.7440. A declaration survives a disconnect. Check both event paths.
assert.ok(findIn('movement', /stepDownUp\(\s*ctx\.rDownUpRef\.current\s*,/).length, 'move detects a down-up jump');
assert.ok(findIn('movement', /stepDownUp\(\s*duF\s*,/).length, 'release detects a down-up jump');
assert.ok(findIn('movement', /autoFlipRef\.current/).length >= 1, 'movement schedules optimal-timing double-jump flip at FLIP_SWEET');
assert.ok(findIn('movement', /isOutwardSpiral\(/).length >= 1, 'movement detects CW/CCW inward-to-outward whirlwind spirals');
assert.ok(findIn('movement', /combatShortcut\(Sf, 'bash', swipeAng\)/).length >= 1, 'movement maps shield-up swipe toward enemy to Shield Bash');
assert.ok(findIn('movement', /combatShortcut\(Sf, 'swipe', swipeAng\)/).length >= 1, 'movement maps sword swipe to Dash or Special');
assert.ok(findIn('movement', /clearHitLock\(/).length >= 1, 'movement clears hit-lock on right-side directional override');
assert.ok(findIn('ui', /_dodgeStep\s*=\s*18\s*\*/).length >= 1, 'dodge travels 3x distance (18 px/frame)');
assert.ok(findIn('movement', /otherPlayerAtCss\(_pTapR\.x, _pTapR\.y\)/).length >= 1, 'controllerless right-side taps forward enemy player taps in wilderness');
assert.ok(findIn('combat', /lockHitMonster\(S, m,/).length >= 2, 'bow/staff projectile hit and sword melee hit lock target');
assert.ok(findIn('combat', /export function lockHitMonster\(/).length >= 1, 'targeting.js owns hit-lock writes');
assert.ok(findIn('combat', /spawnPushbackArrows\(/).length >= 2, 'bow 360° 16-arrow pushback spawns visual arrows');

console.log('controllerless gesture controls, 3x dodge, shield bash, tactical abilities, HUD, and hit-lock checks passed.');

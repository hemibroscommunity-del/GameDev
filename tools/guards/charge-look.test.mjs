/* v2.3.7194 (PERF): run the Charge button's real 200 ms poll and render
   with a controlled clock. It used to wake React on all 300 idle polls. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as looks from '../../src/game/abilityLook.js';
import { drawNow, drawStore } from '../../src/game/drawOnChange.js';
import { chargeBtnOn, reachRange } from '../../src/game/thumbSide.js';
import { chargeShown, playerFightHoldsLock } from '../../src/game/controlVisibility.js';
import { padHeld, dashFacts } from '../../src/game/padHeld.js';

const panel = name => readFileSync(new URL('../../src/ui/panels/' + name + '.jsx', import.meta.url), 'utf8');
const code = panel('ChargeButton').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const flashCode = panel('controlSkin');
const readyFlash = new Function(flashCode.slice(flashCode.indexOf('export const FLASH_MS'), flashCode.indexOf('export function useReadyFlash'))
  .replace(/^export /gm, '') + '\nreturn readyFlash;')();
const state = { rpg: { activeSlot: 'melee' }, _sightPhase: 'none' };
const props = { stateRef: { current: state }, isLandscape: false };
const status = { visible: true, equipped: true, afford: true, cdLeft: 0, cdFrac: 0 };
const refs = [], doc = { visibilityState: 'visible' };
const presses = [];
let freeTouch = false;
let lastDeps, i, clock = 10000, poll, cleanup, dirty, draws = 0, button, right = 24;
const React = {
  useState: () => [0, () => { dirty = true; }],
  useRef: v => refs[i++] ??= { current: v },
  useEffect(f, deps) {
    if (lastDeps && deps.every((value, index) => Object.is(value, lastDeps[index]))) return;
    if (cleanup) cleanup();
    lastDeps = deps;
    cleanup = f();
  },
  useLayoutEffect(f) { f(); },
  startTransition(f) { f(); },
  createElement(type, attrs, ...children) { return { type, attrs, children }; },
};
const deps = {
  ...looks, React, drawNow, drawStore, chargeShown, padHeld, dashFacts, readyFlash,
  useReadyFlash: cooling => readyFlash(React.useRef({}).current, 'one', cooling, clock),
  abilityStatus: () => status, twoButtonsLive: () => !freeTouch, touchFreeLive: () => freeTouch,
  swordTouchMode: () => freeTouch, chargeBtnOn, playerFightHoldsLock, meleeRangeMult: () => 1, reachRange,
  engageGap: (monster, player) => monster.x - player.x, DASH_MAX_REACH_PX: 900,
  pressOn() {}, chargeLock: s => s.target, updateTargeting() {},
  maybeSwordDash(s) { presses.push(s.target); return true; },
  Date: { now: () => clock }, document: doc, usePadWidth() {},
  setInterval(f, ms) { assert.ok(!poll); assert.equal(ms, 200); poll = f; return 7; },
  clearInterval(id) { assert.equal(id, 7); poll = null; },
  thumbAnchor: () => ({ size: 50, right, bottomPx: 10 }),
  padAnchor: (k, l, at) => at, ctlBottom: x => x, Skin: 'skin', SkinTag: 'tag',
  pressOff() {}, WPN_PILL_ICONS: { melee: { on: 'on', off: 'off' } },
};
const ChargeButton = new Function(...Object.keys(deps), code + '\nreturn ChargeButton;')(...Object.values(deps));
function render() {
  i = 0;
  button = ChargeButton(props);
  draws++;
}
function step(count = 1) {
  const before = draws;
  for (let n = 0; n < count; n++) {
    clock += 200;
    dirty = false;
    poll();
    if (dirty) render();
  }
  return draws - before;
}
const skin = () => button.children[0].attrs;
render();
assert.equal(button, null);
assert.equal(step(300), 0, 'one minute with nothing in sight');
state._sightPhase = 'sighted';
assert.equal(step(), 1);
assert.equal(button.attrs['data-charge'], 'ready');
assert.equal(skin().flash, false);
assert.equal(step(300), 0, 'one minute ready');
const tap = () => button.attrs.onTouchStart({ preventDefault() {}, stopPropagation() {} });
state.target = 'new target';
tap();
state._sightPhase = 'none';
tap();
assert.deepEqual(presses, ['new target'], 'press reads live state even before the next poll');
state._sightPhase = 'sighted';
right = 42;
assert.equal(step(), 1);
function checkPosition(size, x, y) {
  const { width, height, right, bottom } = button.attrs.style;
  assert.deepEqual([width, height, right, bottom], [size, size, x, y]);
}
checkPosition(50, right, 10);
// v2.3.7440. Break by letting Charge render over the gesture controls.
// Controllerless touch uses a live monster lock outside sword reach, without a sight phase.
freeTouch = true;
props.stateRef.current = { rpg: state.rpg, player: { x: 0 },
  lockedTarget: { type: 'monster', ref: { x: 400, alive: true, curHp: 10 } } };
step();
assert.equal(button, null, 'controllerless touch hides Charge even on a valid lock');
assert.equal(step(300), 0, 'one minute hidden on controllerless touch');
freeTouch = false;
props.stateRef.current = state;
assert.equal(step(), 1, 'return to thumb anchor');
checkPosition(50, right, 10);
status.afford = false;
step();
assert.equal(skin().state, 'disabled');
status.afford = true;
state._bashDash = { kind: 'sworddash', until: clock + 400 };
step();
assert.equal(skin().held, 'down');
step();
assert.equal(skin().held, 'up');
for (let n = 12; n > 0; n--) {
  status.cdLeft = 200 * n;
  status.cdFrac = status.cdLeft / 2500;
  assert.equal(step(), 1);
  assert.equal(skin().progress, 1 - status.cdFrac);
  assert.equal(skin().state, 'cooldown');
}
status.cdLeft = status.cdFrac = 0;
step();
assert.equal(skin().flash, true);
assert.equal(step(3), 0);
assert.equal(step(), 1, 'ready flash ends');
assert.equal(skin().flash, false);
state._thumbPhase = 'reach';
step();
assert.equal(button, null);
status.cdLeft = 1000;
assert.equal(step(4), 0, 'hidden cooldown');
status.cdLeft = 0;
step();
state._thumbPhase = 'calm';
step();
assert.equal(skin().flash, true, 'hidden cooldown still tracked');
state.rpg.activeSlot = 'staff';
step();
assert.equal(button, null);
state.rpg.activeSlot = 'melee';
doc.visibilityState = 'hidden';
assert.equal(step(4), 0);
doc.visibilityState = 'visible';
step();
assert.equal(skin().flash, false);
state._inDuel = {};
render();   // Parent rendered between polls. The next poll must use that state.
assert.equal(button, null);
delete state._inDuel;
assert.equal(step(), 1);
assert.equal(skin().state, 'normal');
props.stateRef.current = null;
assert.equal(step(), 1, 'losing the character hides a visible button');
assert.equal(button, null);
assert.equal(step(10), 0, 'waiting for the character');
props.stateRef.current = state;
assert.equal(step(), 1, 'the character returned');
assert.equal(button.attrs['data-charge'], 'ready');
cleanup();
assert.equal(poll, null);
console.log('PASS Charge idle, live press, visibility, position, stamina, held face, sweep, flash, parent refresh and cleanup');

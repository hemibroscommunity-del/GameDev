// v2.3.6655: exercise the same presses, movement frames and casts as the HUD.
import assert from 'node:assert/strict';
import { loadSrc } from '../../tools/guards/lib/loadSrc.mjs';
import { startStroke, traceStroke, readStroke } from '../../src/game/dragAim.js';

globalThis.location = { search: '?manual=5' };
const C = await loadSrc('server/test/fixtures/gesture-client.mjs');
const sent = [];
C.setActionTransport({ send: m => { sent.push(m); return true; } });
C.setAbilitiesEnabled(true);
const at = Date.now();
const mon = (id, x, y = 0) => ({ id, x, y, alive: true, curHp: 30, archetype: 'fodder' });
const make = (...monsters) => ({
  currentZone: 'wheel', player: { x: 0, y: 0 }, myId: 'hero', monsters,
  rpg: { activeSlot: 'melee', weapon: { gid: 'a', type: 'sword' }, shield: { gid: 'b' },
    hp: 80, mana: 100, maxMana: 100, stamina: 100, maxStamina: 100 },
  _serverCaps: { whirlWindup: true }, dmgNumbers: [], channel: {},
});
function flick(S, x, y, ms = 95, cancel = false) {
  assert(C.swordDown(S, at));
  C.swordMove(S, x / 2, y / 2, null, at + 30);
  C.swordFrame(S, at + 48, false);
  assert(!S.autoAttack, 'no ordinary attack in the middle of a flick');
  C.swordMove(S, x, y, null, at + ms);
  C.swordLift(S, at + ms, cancel, null, C.combatShortcut);
  assert(!S._swordPress && !S._aiming);
}
function spiral(S, dir, duration = 430, cancel = false) {
  assert(C.swordDown(S, at));
  for (let i = 1; i <= 25; i++) {
    const a = dir * Math.PI * 2.25 * i / 25, r = 10 + i;
    const t = at + i / 25 * duration;
    C.swordMove(S, Math.cos(a) * r, Math.sin(a) * r, null, t);
    C.swordFrame(S, t, false);
    if (duration === 430) assert(!S.autoAttack, 'no ordinary attack mid-spiral');
  }
  C.swordLift(S, at + duration, cancel, null, C.combatShortcut);
}
for (const mode of [4, 5]) {
  C.setManualCombat(mode);
  const close = make(mon(1, 100));
  flick(close, 54, 1);
  assert(close._specialAttack && close._lastSwipe && close.rpg.mana < 100);
  assert(!close._bashDash && !close._tapAtk);
  const far = make(mon(1, -60), mon(2, 215));
  far.lockedTarget = { type: 'monster', id: 1, ref: far.monsters[0], src: 'auto' };
  far.rpg.weapon.type = 'greatsword';
  flick(far, 54, 0);
  assert.equal(far._dashStrike?.targetId, 2, 'flick beats a lock behind you');
  assert.equal(far.lockedTarget.id, 1, 'no permanent retarget');
  assert(!far._tapAtk && !far._lastSwipe && far.rpg.stamina === 100);
  for (const dir of [-1, 1]) {
    const s = make(mon(3, 125));
    spiral(s, dir);
    assert(s._whirlWindup && s.rpg.stamina < 100, 'both spiral directions work on the first attack');
    assert(!s._tapAtk && !s._lastSwipe && !s._dashStrike);
  }
}
const pick = (s, a = 0) => C.strokeTarget(s, 'swipe', a)?.kind;
assert.equal(pick(make(mon(1, 132, 23))), 'special');
assert.equal(pick(make(mon(1, 133, 23))), 'sworddash');
assert.equal(pick(make(mon(1, 900))), 'sworddash');
assert.equal(pick(make(mon(1, 901))), undefined);
assert.equal(pick(make(mon(1, -30))), undefined);
assert.equal(pick(make(mon(1, 0, -180)), -Math.PI / 2), 'sworddash');
const edge = make(mon(1, 184));
flick(edge, 28, 0);
assert.equal(edge._dashStrike?.targetId, 1, 'room for an eastward flick even on a narrow phone');
for (const bad of [{alive:false}, {curHp:0}, {_burPhase:'pile'}, {zone:'elsewhere'}]) {
  assert.equal(pick(make({...mon(1, 180), ...bad})), undefined);
}
for (const change of [{_zoneLoading:true}, {_dying:true}, {_extraction:{}}, {_shieldUp:true},
    {lockedTarget:{type:'player'}}]) {
  assert.equal(pick(Object.assign(make(mon(2, 160)), change)), undefined);
}
for (const slot of ['ranged','staff']) {
  const s = make(mon(1, 170));
  s.rpg.activeSlot = slot;
  assert.equal(pick(s), undefined);
  assert(!C.swordDown(s, at), 'ranged drag remains a ranged drag');
}
const offscreen = Object.assign(make(mon(2, 160)), {camera:{x:-40,y:-40}, _viewW:80, _viewH:80});
flick(offscreen, 50, 0);
assert(!offscreen._bashDash && offscreen._tapAtk, 'an offscreen monster cannot claim a flick');
const noWeapon = make(mon(2, 180));
noWeapon.rpg.weapon = null;
assert.equal(pick(noWeapon), undefined);
const noMana = make(mon(3, 80));
noMana.rpg.mana = 0;
flick(noMana, 48, 0);
assert(!noMana._lastSwipe && !noMana._bashDash);
const cooldown = make(mon(3, 240));
cooldown._abilCd = { sworddash: at + 10000 };
flick(cooldown, 46, 0);
assert(!cooldown._bashDash);
const away = make(mon(1, 150));
flick(away, -58, 0);
assert(away._tapAtk && !away._bashDash, 'empty direction retains ordinary aimed attack');
const cancelled = make(mon(1, 170));
flick(cancelled, 50, 0, 100, true);
assert(!cancelled._tapAtk && !cancelled._bashDash);
const swapped = make(mon(1, 170));
C.swordDown(swapped, at);
C.swordMove(swapped, 55, 0, null, at + 50);
swapped.rpg.weapon.gid = 'other';
C.swordLift(swapped, at + 85, false, null, C.combatShortcut);
assert(!swapped._tapAtk && !swapped._bashDash);
const slow = make(mon(1, 180));
flick(slow, 55, 0, 400);
assert(slow._tapAtk && !slow._bashDash, 'a slow drag aims');
for (const cancel of [true,false]) {
  const s = make(mon(2, 175));
  if (!cancel) s.rpg.stamina = 0;
  spiral(s, 1, 430, cancel);
  assert(!s._whirlWindup && !s._bashDash);
}
for (const [x,y] of [[5,6],[24,0]]) {
  const g = startStroke(at);
  traceStroke(g, x, y, at + 60);
  assert.equal(readStroke(g, at + 85), null);
}
const scrub = startStroke(at);
for (let i = 0; i < 10; i++) traceStroke(scrub, i%2*55, i*6, at + 25*i);
assert.equal(readStroke(scrub, at + 260), null);
const aim = make(mon(1, 146));
spiral(aim, -1, 1150);
assert(!aim._whirlWindup && !aim._bashDash, 'steady rotation is ordinary aim');
for (const event of ['lift','slow','cancel','wrong-finger','far','low','zone']) {
  const s = make(mon(2, 0, event === 'far' ? -241 : -178));
  s._aimAngle = Math.PI;
  if (event === 'low') s.rpg.stamina = 0;
  const finger = (y, id = 7) => ({identifier:id, clientX:110, clientY:220 + y});
  assert(C.shieldDown(s, finger(0), at) && s._shieldUp);
  if (event === 'zone') s.currentZone = 'elsewhere';
  if (event === 'slow') C.shieldMove(s, finger(-44), at + 280);
  C.shieldLift(s, finger(-54, event === 'wrong-finger' ? 8 : 7), event === 'cancel',
    C.combatShortcut, at + (event === 'slow' ? 320 : 110));
  assert.equal(!!s._bashDash, event === 'lift', event);
  if (event === 'lift') {
    assert.equal(s._bashDash.targetId, 2);
    assert.equal(s._bashPose.ang, -Math.PI / 2);
    assert(s.rpg.stamina < 100);
  } else assert.equal(s.rpg.stamina, event === 'low' ? 0 : 100);
  if (event === 'slow') assert.equal(s._shieldManualAngle, -Math.PI / 2);
}
assert(sent.some(m => (m.type || m.event) === 'ability'));
console.log('PASS touch shortcuts, aim, action dispatch, interruptions, range and equipment');
process.exit(0); // The page bundle also schedules background work.

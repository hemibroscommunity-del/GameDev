// Touch sword gestures with an existing monster lock.
import assert from 'node:assert/strict';
import { setManualCombat } from '../../src/game/manualCombat.js';
import { swordDown, swordFrame, swordMove, swordLift, swordNearest, swordAngle, swordSweep } from '../../src/game/swordStick.js';
import { tapAttackDone, tapAttackWaiting } from '../../src/game/tapJump.js';

const T = 10000;
const make = () => {
  const ref = { id: 24, x: 150, y: 100, alive: true, curHp: 3 };
  return { rpg: { activeSlot: 'melee', hp: 80, weapon: { type: 'greatsword' } },
    player: { x: 100, y: 100 }, monsters: [ref], currentZone: 'wheel',
    _facing: 'down', lockedTarget: { type: 'monster', id: ref.id, ref, src: 'auto' } };
};
const attrs = new Map();
const el = { setAttribute: (k,v) => attrs.set(k,v), removeAttribute: k => attrs.delete(k), getAttribute: k => attrs.get(k) };
const mark = 'data-sword-aim';

for (const mode of [4, 5]) {
  setManualCombat(mode);
  if (mode === 5) {
    const behind = make();
    behind.monsters.push({id: 25, x: 100, y: 70, alive: true, curHp: 4},
      {id: 26, x: 100, y: 99, alive: true, curHp: 0});
    swordDown(behind,T);
    swordLift(behind,T+45,false,el);
    assert.equal(behind._latchId, 25, 'turn to the closest living target even behind the character');
    behind.monsters[0].x = 110;
    swordDown(behind,T+500);
    swordLift(behind,T+545,false,el);
    assert.equal(behind._latchId, 24, 're-evaluate on the next centered tap');
  }
  const a = make();
  assert(swordDown(a, T));
  assert.equal(swordMove(a, 6, 8, el), false);
  swordFrame(a, T + 40, false, el);
  assert(!a.autoAttack && !attrs.has(mark));
  swordLift(a, T + 45, false, el);
  assert(swordNearest(a, T + 46));
  assert.equal(a._tapAttacks, 1);
  assert.equal(swordAngle(a, T + 46), null);
  tapAttackDone(a, T + 46, 'swing', T + 46);
  assert(!swordNearest(a, T + 47));

  for (const [dx,dy] of [[25,0],[35,18],[0,40],[-35,26],[-45,0],[-45,-25],[0,-12],[14,-12]]) {
    const s = make(), angle = Math.atan2(dy, dx);
    assert(swordDown(s, T));
    assert(swordMove(s, dx, dy, el));
    swordFrame(s, T + 200, false, el);
    assert(s.autoAttack && attrs.has(mark));
    assert(!swordNearest(s, T + 201));
    s.swingTimer = T + 201;
    s.isSwinging = true;
    assert.equal(swordSweep(s, T + 201), angle);
    assert.equal(s._aimAngle, angle);
    swordLift(s, T + 202, false, el);
    assert(!s.autoAttack && !attrs.has(mark) && !tapAttackWaiting(s, T + 203));
    assert.equal(swordAngle(s, T + 300), angle);
    assert.equal(swordAngle(s, T + 601), null);
  }

  const flick = make();
  swordDown(flick, T);
  swordMove(flick, 0, -23, el);
  swordLift(flick, T + 12, false, el);
  flick.swingTimer = T + 20;
  flick.isSwinging = true;
  tapAttackDone(flick, T + 20, 'swing', flick.swingTimer);
  assert.equal(swordSweep(flick, T + 21), -Math.PI / 2);
  assert.equal(swordAngle(flick, T + 421), null);

  const f = make();
  swordDown(f, T);
  swordMove(f, -27, 0, el);
  swordLift(f, T + 12, false, el);
  assert.equal(swordAngle(f, T + 15), Math.PI);
  assert.equal(f._tapAttacks, 1);
  f.rpg.activeSlot = 'ranged';
  assert(!tapAttackWaiting(f, T + 16));
  f.rpg.activeSlot = 'melee';
  assert(!tapAttackWaiting(f, T + 17));

  for (const interrupt of ['blur','death','swap','zone','center']) {
    const s = make();
    swordDown(s,T);
    swordMove(s, 0, -28, el);
    if (interrupt === 'swap') s.rpg.activeSlot = 'staff';
    if (interrupt === 'zone') s.currentZone = 'town';
    if (interrupt === 'center') {
      assert(!swordMove(s, 0, 0, el));
      assert(!attrs.has(mark));
      if (mode === 4) assert(swordNearest(s,T+20));
    }
    swordFrame(s, T+25, interrupt === 'death', el);
    swordLift(s, T+42, interrupt === 'blur', el);
    assert(!s.autoAttack && !s._aiming && !attrs.has(mark) && !s._swordPress && !s._tapAtk, interrupt);
  }
}
setManualCombat(4);
const held = make();
swordDown(held,T);
swordFrame(held,T+120,false,el);
assert(held.autoAttack && swordNearest(held,T+121));
swordMove(held, -36, 20, el);
assert(!swordNearest(held,T+122));
swordLift(held,T+123,true,el);
for (const slot of ['ranged','staff']) {
  const s = make(); s.rpg.activeSlot = slot;
  assert(!swordDown(s, T));
}
for (const mode of [0,1,2,3]) {
  setManualCombat(mode);
  assert(!swordDown(make(),T));
}
console.log('PASS: sword tap, nearest target, hold, free aim, lift, flick and interruption in both touch layouts');

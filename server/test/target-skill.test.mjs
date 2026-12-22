/* v2.3.6654: The phone's actual targeting rules, without a worker or game. */
import assert from 'node:assert/strict';
import { skillPosition } from '../../src/game/skillPosition.js';
import { loadSrc } from '../../tools/guards/lib/loadSrc.mjs';

globalThis.location = { search: '?manual=5' };
const { skillTarget, skillInReach, specialPerimeter, rangedSpecial } = await loadSrc('src/game/targetSkill.js');
const mon = (id, x, y = 0) => ({ id, x, y, alive: true, curHp: 10, archetype: 'fodder' });
const lock = ref => ({ type: 'monster', id: ref.id, ref });
const S = { player: { x: 0, y: 0 }, rpg: { activeSlot: 'melee', weapon: { type: 'sword' } } };
assert.equal(rangedSpecial(S.rpg), false, 'sword follows the monster');
assert.equal(rangedSpecial({ weapon: { type: 'greatsword' } }), false);
const near = mon(1, -60), far = mon(2, 240);
S.monsters = [near, far];
S.lockedTarget = lock(far);
S._thumbPhase = 'threat'; // still outside the normal swing
assert.equal(skillTarget(S, 'whirl'), far);
S._dying = true;
assert.equal(skillTarget(S, 'whirl'), null, 'no action over the death screen');
assert.equal(skillInReach(S, 'bash', far), false, 'a held action also clears');
S._dying = false;
assert.equal(skillTarget(S, 'bash'), far);
assert.equal(skillTarget(S, 'special'), null, 'a nearer bystander does not move a locked control');
far.x++;
assert.equal(skillInReach(S, 'whirl', far), false, 'no hold past the cast radius');
assert.equal(skillTarget(S, 'bash'), null);
S.lockedTarget = null;
assert.equal(skillTarget(S, 'whirl'), null, 'requires an actual lock');
near.x = -70;
assert.equal(skillTarget(S, 'bash'), near);
near.x--;
assert.equal(skillTarget(S, 'bash'), null, 'no dash for an unnamed target');

// A slime's centre is 23 px above its feet. The spin reaches 108 + 24.
far.x = 132;
far.y = 23;
assert.ok(specialPerimeter(S.rpg) >= Math.hypot(far.x, far.y));
assert.equal(skillTarget(S, 'special'), near);
S._swordPress = { angle: 0 };
assert.equal(skillTarget(S, 'special'), far, 'a directed swing prefers its side');
far.renderX = 133;
assert.equal(skillInReach(S, 'special', far), false);
far.renderX = 100;
far.x = 151;
assert.equal(skillInReach(S, 'special', far), false, 'worker distance cap');
near._burPhase = 'pile';
assert.equal(skillTarget(S, 'special'), null);
near._burPhase = null;
near.curHp = 0;
assert.equal(skillTarget(S, 'special'), null);
S.monsters = [mon(2, 20)];
assert.equal(skillInReach(S, 'special', far), false, 'old object after a snapshot');
S.lockedTarget = { type: 'player', ref: near };
assert.equal(skillTarget(S, 'special'), null, 'no PvE overlay in a duel');

const front = mon('front', 160, 23), last = mon('last', -200);
S.monsters = [front, last];
S.lockedTarget = null;
S._discKind = 'stick';
S._facingAngle = 0;
for (const type of ['bow', 'staff']) {
  const slot = type === 'bow' ? 'ranged' : 'staff';
  S.rpg = { activeSlot: slot, [slot + 'Weapon']: { type } };
  assert.equal(rangedSpecial(S.rpg), true, type + ' stays above Attack');
  assert.ok(specialPerimeter(S.rpg) > 220);
  S._aiming = false;
  S._bowSight = null;
  last.x = -200;
  last._hitByMeAt = Date.now();
  assert.equal(skillTarget(S, 'special'), last, type + ' combo follows last hit');
  last.x = -676;
  assert.equal(skillTarget(S, 'special'), null, 'combo retention cannot extend actual range');
  last._hitByMeAt = 0;
  assert.equal(skillTarget(S, 'special'), front, 'first attack follows facing');
  S._aiming = true;
  S._aimAngle = 0;
  S._bowSight = { d: 120, id: front.id };
  assert.equal(skillTarget(S, 'special'), front);
  S._aimAngle = Math.PI / 2;
  S._bowSight = null;
  assert.equal(skillTarget(S, 'special'), null, 'no target on the aimed line');
}
console.log('PASS contextual monster skills, ranges, validity and aim');

const box = { width: 430, height: 775, top: 0, vh: 775 };
const view = {camera: {x: 80, y: 100}, player: {x: 136, y: 250}, _worldScaleX: 2, _worldScaleY: 2};
const foe = {x: 175, y: 245};
const spot = kind => skillPosition(view, foe, box, 176, kind);
const special = spot('special'), whirl = spot('whirl');
assert.equal(special.y + 24, 290, 'first skill is level with the feet, clear of the monster label');
assert.ok(special.x > 190 && whirl.y >= special.y + 52);
assert.deepEqual(spot('bash'), special);
foe.x = 280;
assert.ok(spot('special').x + 48 < 400);
foe.y = 398;
assert.ok(spot('whirl').y + 48 <= 591);
foe.y = 450;
assert.equal(spot('whirl'), null);
foe.y = 114;
assert.equal(spot('special'), null);
console.log('Target actions clear the HUD, target and controller at 2x zoom.');
process.exit(0); // The bundled client also schedules image loads.

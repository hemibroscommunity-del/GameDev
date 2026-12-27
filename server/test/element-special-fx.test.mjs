import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEAPON_MATTER } from '../../src/rendering/elementAttack.js';
import { paintSpecialCut, paintSpecialFlight, paintSpecialField, SPECIAL_EXTRA_MAX } from '../../src/rendering/elementSpecialFx.js';
import { rememberElementField, elementFields, fieldDuration, clearElementFields } from '../../src/game/elementSpecialFields.js';

const elements = Object.keys(WEAPON_MATTER);
const headings = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4);
function draws(fn) {
  const commands = [];
  fn({ place: (...args) => commands.push(args) });
  for (const [cell, x, y, a, w, h, alpha] of commands) {
    assert.ok(typeof cell === 'string' || typeof cell === 'number');
    assert.ok([x,y,a,w,h,alpha].every(Number.isFinite));
    assert.ok(w > 0 && h > 0 && alpha >= 0 && alpha <= .65);
  }
  return commands;
}

test('30 paid element/weapon combinations and eight headings; material silhouette instead of tint', () => {
  for (const weapon of ['sword', 'bow', 'staff']) {
    const signatures = new Set();
    for (const elem of elements) {
      for (const aim of headings) {
        function render() {
          return draws(fx => weapon === 'sword'
            ? paintSpecialCut(fx, elem, 100, 100, aim, 130, 300, 100, 60, 1, false)
            : paintSpecialFlight(fx, elem, { isSpecial: true, isStaff: weapon === 'staff', _renderX: 100, _renderY: 100 }, aim, 1, 12345, 35, .6, 1.4, false));
        }
        const a = render();
        assert.ok(a.length && a.length <= SPECIAL_EXTRA_MAX);
        assert.deepEqual(a, render(), 'same animation time has the same appearance');
        assert.ok(a.every(([cell, x, y]) => cell !== 'orb' && cell !== 'arrow' && Math.hypot(x - 100, y - 100) < 100));
        if (aim === 0) signatures.add(JSON.stringify(a.map(c => c.slice(1, 6))));
      }
    }
    assert.equal(signatures.size, 10, weapon);
  }
});
test('neutral, ordinary and blocked/held shots draw no extras; reduced motion is bounded', () => {
  const shot = { _renderX: 100, _renderY: 100 };
  const f = (elem, p, still = false) => draws(fx => paintSpecialFlight(fx, elem, { ...shot, ...p }, 1, 1, 12345, 35, .6, 1.4, still));
  assert.equal(f(null, { isSpecial: true }).length, 0);
  assert.equal(f('fire', { isSpecial: true }).length, 0);
  for (const elem of elements) {
    assert.equal(f(elem, {}).length, 0);
    for (const k of ['_held', 'planted', 'planting', 'stuckIn']) assert.equal(f(elem, { isSpecial: true, [k]: true }).length, 0);
    assert.equal(f(elem, { isSpecial: true }, true).length, 2);
    assert.equal(draws(fx => paintSpecialCut(fx, elem, 0, 0, 0, 130, 300, 100, 60, -1, true)).length, 2);
  }
});
test('tactical fields only accent actual cast radius and expire independently', () => {
  const S = { currentZone: 'town' };
  rememberElementField(S, 'pushback', null, 0, 0, 180, 0);
  assert.equal(elementFields(S, 1).length, 0);
  for (const elem of elements) for (const kind of ['pushback', 'heal', 'whirl']) {
    const field = { kind, elem, x: 0, y: 0, radius: 180, t0: 0 };
    const a = draws(fx => paintSpecialField(fx, field, 230, 460, false));
    assert.equal(a.length, kind === 'pushback' ? 16 : SPECIAL_EXTRA_MAX);
    assert.ok(a.every(c => Math.hypot(c[1], c[2]) <= 180));
    if (kind === 'heal') assert.ok(a.every(c => c[0] !== 'arrow' && c[0] !== 'orb'));
    assert.equal(draws(fx => paintSpecialField(fx, field, 460, 460)).length, 0);
  }
  for (let i = 0; i < 20; i++) rememberElementField(S, 'pushback', 'frost', 0, 0, 999, i, 99);
  const a = elementFields(S, 30);
  assert.equal(a.length, 8);
  assert.equal(a[0].radius, 600); assert.equal(a[0].count, 16);
  assert.equal(fieldDuration(a[0]), 460);
  assert.equal(elementFields(S, 480).length, 0);
  rememberElementField(S, 'heal', 'water', 0, 0, 38, 500);
  S.currentZone = 'other';
  assert.equal(elementFields(S, 501).length, 0);
  rememberElementField(S, 'heal', 'water', 0, 0, 38, 500);
  clearElementFields(S); assert.equal(elementFields(S, 501).length, 0);
});

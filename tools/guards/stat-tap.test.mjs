/* ═══ v2.3.6935: A TAP ON ATK OR DEF LIGHTS WHAT ADDS UP TO IT (card OG part 15) ═══
 *
 * The owner, 2026-12-01: "Make tapping on ATK and DEF instead highlight the
 * items and points contributing to that stat instead of taking to points
 * allocation screen."  src/game/statTap.js says what feeds which (from the
 * worker's own sheet, server/src/power.js sheetOf).  Fails:
 *   T1  the state: a tap lights, the same tap puts out, the other badge
 *       switches, a clear puts out, nonsense leaves it be;
 *   T2  ATK: the style's weapon (and the flame amulet only with an element
 *       weapon), its lane's Damage, Luck, Speed, Special (Elemental only with an
 *       element weapon; never Range), the shared Mana; no unspent stat;
 *   T3  DEF: the chest and legs only (never the shield, cape, gem or a
 *       weapon), the shared HP, Defense and Dodge; its lane 'shared';
 *   T4  a cell's light: null with nothing lit, 'lit' or 'dim' else;
 *   T5  the screens: GearTab's cells ask cellLight, the card puts it out on a
 *       tap elsewhere and on leaving, and no badge opens Points.
 * Run: node tools/guards/stat-tap.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statTapTo, makeStatTapBus, statFeeds, cellLight, feedPointsTotal, STAT_TAP_OFF } from '../../src/game/statTap.js';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

ok('T1 one state, one transition', () => {
  const a = statTapTo(STAT_TAP_OFF, { tap: 'atk', cat: 'bow' });
  assert.deepEqual({ ...a }, { kind: 'atk', cat: 'bow' });
  assert.equal(statTapTo(a, { tap: 'atk', cat: 'bow' }), STAT_TAP_OFF, 'the second tap puts it out');
  assert.equal(statTapTo(a, { tap: 'def', cat: 'bow' }).kind, 'def', 'the other badge switches');
  assert.equal(statTapTo(a, { clear: true }), STAT_TAP_OFF);
  for (const x of [null, 'atk', {}, { tap: 'elo' }, { tap: '__proto__' }]) assert.equal(statTapTo(a, x), a);
  assert.equal(statTapTo(null, { tap: 'atk', cat: '__proto__' }).cat, 'sword');
  const bus = makeStatTapBus(); const seen = [];
  bus.subscribe((s) => seen.push(s && s.kind));
  bus.go({ tap: 'def' }); bus.go({ tap: 'def' }); bus.go({ clear: true });
  assert.deepEqual(seen, ['def', null], 'a listener hears a change only');
});

const R = {
  weapon: { type: 'melee', name: 'Blade' },
  rangedWeapon: { type: 'bow', name: 'Bow', element1: 'flame' },
  staffWeapon: null,
  armor: { name: 'Torso' }, legsArmor: null, shield: { name: 'Pine' }, amulet: { gem: 'flame', tier: 't1' },
  prog3: {
    atk: { sword: { dmg: 5, luck: 2, aspd: 0, special: 1, range: 4, elem: 3 }, bow: { dmg: 1, elem: 2 } },
    alloc: { hp: 6, def: 0, dodge: 2, mana: 3, stam: 9, move: 4, eres: 1 },
  },
};

ok('T2 ATK: the weapon, its lane, the mana', () => {
  const s = statFeeds(R, 'atk', 'sword');
  assert.deepEqual([...s.cells], ['sword'], 'no element: no amulet');
  assert.deepEqual(s.points.map((p) => p.stat + p.n), ['dmg5', 'luck2', 'special1', 'mana3'], 'no range, no elem without an element, no unspent');
  assert.equal(s.lane, 'sword');
  assert.equal(feedPointsTotal(s), 11);
  const b = statFeeds(R, 'atk', 'bow');
  assert.deepEqual([...b.cells], ['bow', 'amulet'], 'a flame amulet with an element weapon');
  assert.deepEqual(b.points.map((p) => p.stat + p.n), ['dmg1', 'elem2', 'mana3']);
  const st = statFeeds(R, 'atk', 'staff');
  assert.deepEqual([...st.cells], [], 'no staff worn: nothing lit');
  assert.equal(statFeeds({ ...R, amulet: { gem: 'frost' } }, 'atk', 'bow').cells.indexOf('amulet'), -1);
});

ok('T3 DEF: chest and legs, HP, Defense, Dodge', () => {
  const d = statFeeds(R, 'def', 'sword');
  assert.deepEqual([...d.cells], ['chest']);
  assert.deepEqual(d.points.map((p) => p.stat + p.n), ['hp6', 'dodge2']);
  assert.equal(d.lane, 'shared');
  const full = statFeeds({ ...R, legsArmor: { name: 'Greaves' } }, 'def', 'bow');
  assert.deepEqual([...full.cells], ['chest', 'legs']);
  for (const c of ['shield', 'cape', 'gem', 'sword', 'amulet']) assert.equal(full.cells.indexOf(c), -1, c);
  assert.deepEqual([...statFeeds(null, 'def').cells], []);
});

ok('T4 a cell\'s light', () => {
  const f = statFeeds(R, 'def', 'sword');
  assert.equal(cellLight(null, f, 'chest'), null);
  assert.equal(cellLight({ kind: 'def', cat: 'sword' }, f, 'chest'), 'lit');
  assert.equal(cellLight({ kind: 'def', cat: 'sword' }, f, 'shield'), 'dim');
});

ok('T5 the screens', () => {
  const gear = read('src/ui/mobile/dash/GearTab.jsx');
  const cell = gear.slice(gear.indexOf('const GearCellView'), gear.indexOf('const GearTabChoice'));
  assert.match(cell, /cellLight\(tap, statFeeds\(R, tap\.kind, tap\.cat\), c\.id\)/);
  assert.match(cell, /data-stat-light=/);
  const card = read('src/ui/mobile/dash/OneBroCard.jsx');
  assert.match(card, /addEventListener\('pointerdown', away, true\)/, 'a tap elsewhere puts it out');
  assert.match(card, /removeEventListener\('pointerdown', away, true\)/);
  assert.match(card, /\[st\.tab, st\.page\]/, 'a tab or a page puts it out');
  const badges = read('src/ui/mobile/dash/StatBadges.jsx');
  assert.doesNotMatch(badges, /openPoints|heroSectionBus|dashboardPanelBus/, 'a badge never opens Points itself');
});

console.log(`stat-tap: ${n} passed`);

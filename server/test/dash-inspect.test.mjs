/* ═══ v2.3.6926: ANOTHER PLAYER INSIDE THE DASHBOARD (card OG part 5; src/game/dashInspect.js; `?dashinspect=0` today's pop-up) ═══
 *
 * The owner, 2026-12-01: "... "inspect" players just changes the dashboard
 * instead of a new overlay menu."  This suite imports nothing from
 * server/src: it tests the page's own rules and does not deploy.
 *
 *   1. THE SWITCH: on by default; `?dashinspect=0` off; never under the new frame;
 *      a window only for your own card, the switch off, or "..." pressed;
 *   2. THE VIEW'S ONE STATE: show, a piece's card (the same again closes it),
 *      back, leave, gone (only the one shown), nonsense changes nothing;
 *   3. THE STORE: the pop-up serves it, a call runs its handler, leaving calls
 *      its close once, unserve clears it without a call, the player leaving
 *      the world ends it, a change of their blob draws it again once;
 *   4. THE PANELS' FACTS: Sword, Bow, Staff in that order; the six pieces at
 *      their cells of the nine, the weapon at its hand's cell, unknown plain;
 *   5. THE BUTTONS CALL THE POP-UP'S OWN HANDLERS: the band's file sends
 *      nothing (no act, no send), and no "% of" line. */
import { readFileSync } from 'node:fs';
import { dashInspectWanted, dashInspectLive, inspectIsWindow, dashInspectTo, makeDashInspectBus, dashInspectCheck,
  DASH_INSPECT_NONE, peerWeaponLevels, peerGearGrid, peerWeaponCell, NINE } from '../../src/game/dashInspect.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; return; }
  failures++;
  console.log('FAIL ' + name + (detail !== undefined ? ' -- ' + JSON.stringify(detail) : ''));
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/* 1 */
check('1a on by default', dashInspectWanted('') === true && dashInspectWanted('?x=1') === true);
check('1b ?dashinspect=0 off', dashInspectWanted('?dashinspect=0') === false);
check('1c live under the former look only', dashInspectLive(false, '') === true && dashInspectLive(true, '') === false);
check('1d window: none', inspectIsWindow(null, true) === false);
check('1e window: a peer in the band', inspectIsWindow({ id: 'a' }, true) === false);
check('1f window: switch off, self, ...', inspectIsWindow({ id: 'a' }, false) && inspectIsWindow({ id: 'a', self: true }, true) && inspectIsWindow({ id: 'a', popup: true }, true));

/* 2 */
let s = dashInspectTo(null, { show: 'p1' });
check('2a show', s.id === 'p1' && s.item === null);
check('2b same show is the same object', dashInspectTo(s, { show: 'p1' }) === s);
const si = dashInspectTo(s, { item: 'chest' });
check('2c item', si.item === 'chest');
check('2d same item again closes', dashInspectTo(si, { item: 'chest' }).item === null);
check('2e unknown cell ignored', dashInspectTo(si, { item: 'helmet' }) === si);
check('2f itemBack', dashInspectTo(si, { itemBack: 1 }).item === null && dashInspectTo(s, { itemBack: 1 }) === s);
check('2g new player resets the item', dashInspectTo(si, { show: 'p2' }).item === null);
check('2h leave', dashInspectTo(si, { leave: 1 }) === DASH_INSPECT_NONE);
check('2i gone: only the one shown', dashInspectTo(si, { gone: 'zz' }) === si && dashInspectTo(si, { gone: 'p1' }).id === null);
check('2j nonsense', dashInspectTo(si, { foo: 1 }) === si && dashInspectTo(si, null) === si);
check('2k nothing shown: an item does nothing', dashInspectTo(DASH_INSPECT_NONE, { item: 'chest' }) === DASH_INSPECT_NONE);

/* 3 */
{
  const b = makeDashInspectBus();
  let heard = 0; b.subscribe(() => { heard++; });
  const calls = [];
  const ref = { current: { trade: () => calls.push('trade'), close: () => { calls.push('close'); b.unserve(ref); } } };
  b.serve({ ip: { id: 7, name: 'Ann' }, rel: { friend: false, party: false }, partyCap: true }, ref);
  check('3a serve shows them', b.state.id === '7' && b.view && b.view.ip.name === 'Ann' && heard === 1);
  check('3b a call runs the handler', b.call('trade') === true && calls[0] === 'trade');
  check('3c a missing handler is no call', b.call('nope') === false);
  b.go({ item: 'sword' });
  b.go({ leave: 1 });
  check('3d leave calls close once', calls.filter((c) => c === 'close').length === 1 && b.state.id === null && b.view === null);
  b.serve({ ip: { id: 'q' } }, ref);
  const h0 = heard; b.unserve(ref);
  check('3e unserve clears without a call', b.state.id === null && heard === h0 + 1 && calls.filter((c) => c === 'close').length === 1);
  b.serve({ ip: { id: 'q' } }, ref);
  const blob = { ap: 1 };
  check('3f present: no change', dashInspectCheck({ q: { rpgData: blob } }, b) === false && b.state.id === 'q');
  const h1 = heard;
  dashInspectCheck({ q: { rpgData: blob } }, b);
  check('3g the same blob: not drawn again', heard === h1);
  dashInspectCheck({ q: { rpgData: { ap: 2 } } }, b);
  check('3h a new blob: drawn again once', heard === h1 + 1);
  check('3i gone: ends it', dashInspectCheck({}, b) === true && b.state.id === null);
  check('3j nobody shown: no check', dashInspectCheck({}, b) === false);
}

/* 4 */
const w = peerWeaponLevels({ melee: 12, bow: 3, staff: 0 });
check('4a three in order', w.map((x) => x.cat).join(',') === 'sword,bow,staff');
check('4b levels', w[0].lv === 12 && w[1].lv === 3 && w[2].lv === null);
check('4c none yet', peerWeaponLevels(null).every((x) => x.lv === null));
check('4d weapon cell', peerWeaponCell('greatsword') === 'sword' && peerWeaponCell('longbow') === 'bow' && peerWeaponCell('staff') === 'staff' && peerWeaponCell('') === 'sword');
const g = peerGearGrid([
  { slot: 'weapon', ghost: false, iconSrc: 'w' }, { slot: 'shield', ghost: true }, { slot: 'chest', ghost: false, iconSrc: 'c' },
  { slot: 'legs', ghost: true }, { slot: 'cape', ghost: false, iconSrc: 'k' }, { slot: 'amulet', ghost: false, iconSrc: 'a' },
], 'bow');
check('4e nine in Gear order', g.map((c) => c.cell).join(',') === NINE.join(','));
const at = Object.fromEntries(g.map((c) => [c.cell, c.row ? c.row.iconSrc : null]));
check('4f pieces at their cells', at.bow === 'w' && at.chest === 'c' && at.cape === 'k' && at.amulet === 'a');
check('4g unknown plain', at.sword === null && at.staff === null && at.shield === null && at.legs === null && at.gem === null);

/* 5 */
const ui = src('src/ui/mobile/dash/DashInspect.jsx');
check('5a the band sends nothing', !/\bact\(|\.send\(|_send\(/.test(ui));
check('5b no "% of" line', !/% of/.test(ui));
check('5c Back wears data-esc', /data-inspect-act="back" data-esc=""/.test(ui));
const pop = src('src/ui/panels/InspectPlayerPanel.jsx');
check('5d the pop-up serves its own handlers', /useDashInspectServe\(React, _dashOn/.test(pop) && /friend: toggleFriend/.test(pop) && /onClick: toggleFriend/.test(pop));

console.log(`dash-inspect: ${passes} passed, ${failures} failed`);
if (failures) process.exit(1);

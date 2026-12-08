/* v2.3.7201: THE BOW NEEDS ARROWS, THE PAGE'S RULES (card ARW PR 2).
 *
 * src/game/arrows.js, played: the badge's words, the dry bow's gate (its
 * words once a running-out, its pluck paced), the local count a shot takes,
 * the carve's crouch, the worker's three messages, and the cap gating all of
 * it.  Imports no worker code.  The worker's half is arrows.test.mjs.
 *
 * Break proofs (each turns this red):
 *   arrows.js arrowsDryShot: `if (!S._arrowsSaid)` gone  -> FAIL 3 (said once)
 *   arrows.js arrowsOn: always true                      -> FAIL 1 (no cap, nothing new)
 *   arrows.js arrowsSpend: `Math.min(have, ...)` gone     -> FAIL 4 (never under 0)
 *   arrows.js CARVE_LOGS: a sixth key                     -> FAIL 6 here, and mirror-audit (the worker's five)
 */
import {
  ARROWS, arrowsOn, arrowsHeld, arrowBadge, bowBadgeView, isCarveLog, canCarve, carveStart, carveEnd,
  arrowsDry, arrowsDryShot, arrowsSpend, onArrowsWire,
} from '../../src/game/arrows.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}

const bow = { type: 'bow', tierMult: 1 };
const page = (n, caps) => ({
  _serverCaps: caps === undefined ? { arrows: 1 } : caps,
  rpg: { rangedWeapon: bow, inventory: n == null ? {} : { arrows: n, wood_pine_log: 2 } },
  player: { x: 100, y: 200 }, currentZone: 'wheel',
});
const fx = () => { const f = { said: [], plucks: 0 }; f.tell = (k, p) => f.said.push(p ? [k, p] : k); f.pluck = () => { f.plucks++; }; return f; };

/* 1. the cap gates everything */
{
  const S = page(0, {});
  check('1. no cap: arrows are off, nothing is dry, no badge, no carve', !arrowsOn(S) && !arrowsDry(S) && bowBadgeView(S) === null && !canCarve(S, 'wood_pine_log', 2));
  const f = fx();
  check('1. ...the held bow shoots (no gate, no words)', arrowsDryShot(S, 1000, f) === false && f.said.length === 0 && f.plucks === 0);
  check('1. ...a shot takes nothing from the bag', arrowsSpend(S, 1) === 0 && S.rpg.inventory.arrows === 0);
  check('1. ...the worker\'s messages are not taken', onArrowsWire(S, 'arrows_out', {}, f) === null && S.rpg.inventory.arrows === 0);
}

/* 2. the badge */
{
  const want = [[0, '0'], [7, '7'], [100, '100'], [999, '999'], [1000, '1K'], [1234, '1.2K'], [9999, '9.9K'], [12345, '12K'], [999999, '999K'], [1250000, '1.2M'], [-5, '0'], [NaN, '0']];
  const got = want.map(([n]) => arrowBadge(n));
  check('2. the badge: 999 and under whole, then "1.2K"', want.every(([, w], i) => got[i] === w), { got });
  check('2. ...on the bow\'s well, red at 0', JSON.stringify(bowBadgeView(page(0))) === JSON.stringify({ text: '0', empty: true })
    && JSON.stringify(bowBadgeView(page(1500))) === JSON.stringify({ text: '1.5K', empty: false }));
  const S = page(5); S.rpg.rangedWeapon = null;
  check('2. ...and none with no bow', bowBadgeView(S) === null && !arrowsDry(S));
}

/* 3. the empty bow */
{
  const S = page(0), f = fx();
  check('3. a bow at 0 does not shoot', arrowsDryShot(S, 1000, f) === true);
  for (let t = 1016; t < 5000; t += 16) arrowsDryShot(S, t, f);
  check('3. ...says "No arrows" ONCE a running-out, however long it is held', f.said.length === 1 && f.said[0] === 'dry', f.said);
  check('3. ...and plucks dry at most a DRY_PLUCK_MS', f.plucks === Math.ceil(4000 / ARROWS.DRY_PLUCK_MS) || f.plucks === Math.floor(4000 / ARROWS.DRY_PLUCK_MS) + 1, f.plucks);
  S.rpg.inventory.arrows = 3;
  check('3. arrows in the bag: it shoots, and the words are owed again', arrowsDryShot(S, 6000, f) === false && S._arrowsSaid === false);
  S.rpg.inventory.arrows = 0;
  arrowsDryShot(S, 7000, f);
  check('3. ...run out again: said again (once)', f.said.length === 2);
}

/* 4. the local count */
{
  const S = page(2);
  check('4. a shot takes one', arrowsSpend(S, 1) === 1 && arrowsHeld(S) === 1);
  check('4. ...the last one leaves no stack', arrowsSpend(S, 1) === 1 && !Object.prototype.hasOwnProperty.call(S.rpg.inventory, 'arrows'));
  check('4. ...and never under 0', arrowsSpend(S, 1) === 0 && arrowsHeld(S) === 0);
  const V = page(10);
  for (let i = 0; i < 3; i++) arrowsSpend(V, 1);
  check('4. a volley of three takes three', arrowsHeld(V) === 7);
  const J = page(null); J.rpg.inventory.arrows = '__proto__';
  check('4. a junk count reads as none', arrowsHeld(J) === 0);
}

/* 5. the carve */
{
  const S = page(0);
  check('5. a log in the bag may be carved', canCarve(S, 'wood_pine_log', 2));
  check('5. ...not a key that is no log (arrows, a fish, __proto__, hardened wood)',
    ['arrows', 'fish_cod', '__proto__', 'hardened_pine', 'wood_arrows'].every((k) => !canCarve(S, k, 5)));
  check('5. ...nor a log you have none of', !canCarve(S, 'wood_pine_log', 0));
  const f5 = fx();
  check('5. the crouch starts where you stand', carveStart(S, 'wood_pine_log', 1000, 100) === true && S._carving && S._carving.doneAt === 1000 + ARROWS.CARVE_MS && S._carving.x === 100);
  check('5. ...one at a time', carveStart(S, 'wood_softwood', 1100) === false && !canCarve(S, 'wood_softwood', 1));
  check('5. ...it holds until its time, saying nothing yet', carveEnd(S, 1500, f5) === false && !!S._carving && f5.said.length === 0);
  check('5. ...and ends on its clock with "+100"', carveEnd(S, 1000 + ARROWS.CARVE_MS, f5) === true && S._carving === null && JSON.stringify(f5.said) === JSON.stringify([['carved', { n: 100 }]]), f5.said);
  check('5. no cap: no crouch', carveStart(page(0, {}), 'wood_pine_log', 1) === false);
}

/* 6. the worker's three */
{
  const S = page(0), f = fx();
  S._arrowsSaid = true;
  check('6. `arrows_carved`: the new total in the bag, the crouch begins, the words owed again',
    onArrowsWire(S, 'arrows_carved', { log: 'wood_pine_log', n: 100, arrows: 100 }, f) === 'carved'
    && S.rpg.inventory.arrows === 100 && S._arrowsSaid === false && !!S._carving && S._carving.n === 100 && f.said.length === 0, { inv: S.rpg.inventory, said: f.said });
  check('6. ...a second receipt while it plays says "+100" at once', onArrowsWire(S, 'arrows_carved', { log: 'wood_softwood', n: 100, arrows: 200 }, f) === 'carved'
    && JSON.stringify(f.said[0]) === JSON.stringify(['carved', { n: 100 }]) && S.rpg.inventory.arrows === 200, f.said);
  check('6. `carve_refused`: the crouch ends, the reason said', onArrowsWire(S, 'carve_refused', { why: 'no-log' }, f) === 'refused' && S._carving === null && f.said[1] === 'no-log');
  check('6. ...a junk reason reads as off', onArrowsWire(S, 'carve_refused', { why: '<b>' }, f) === 'refused' && f.said[2] === 'off');
  check('6. `arrows_out`: the count is 0, said once', onArrowsWire(S, 'arrows_out', { arrows: 0 }, f) === 'out' && arrowsHeld(S) === 0 && f.said[3] === 'dry');
  check('6. ...and not again while still dry (the held bow\'s words are the same once)', onArrowsWire(S, 'arrows_out', {}, f) === 'out' && arrowsDryShot(S, 9000, f) && f.said.length === 4, f.said);
  /* the worker's five (TRAPPING.LOGS) are held to these by mirror-audit */
  check('6. the five logs a carve takes', ARROWS.CARVE_LOGS.length === 5 && ARROWS.CARVE_LOGS.every(isCarveLog) && ARROWS.CARVE_LOGS.every((k) => /^wood_/.test(k)), ARROWS.CARVE_LOGS);
}

console.log(`\narrows-page: ${passes} passed, ${failures} failed`);
if (failures) { console.log(`${failures} FAILED`); process.exit(1); }

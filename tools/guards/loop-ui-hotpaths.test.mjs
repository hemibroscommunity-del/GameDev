/* ═══ v2.3.7198: CLIENT LOOP, UI & WIRE HOT-PATH REGRESSION GUARD ═══
 *
 * Pins the hot-loop, reflow, idle-UI, and O(1) lookup optimizations across
 * client sim, UI, minimap, and networking without hardcoding any big file path
 * (uses readSystem from ./lib/filesOf.mjs per tests-by-system.test.mjs).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findIn } from './lib/filesOf.mjs';
import { monBlockScan, monPushOut, hasNearbyLiveMonster, hasMonsterUnderRect, compactGroundLoot } from '../../src/game/loopScratch.js';
import { teachRoute4 } from '../../src/game/teachRoute.js';
import { makeFramePacer } from '../../src/game/framePacer.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 300))); }
}

/* ── 1. loopScratch unit behavior ── */
{
  const mons = [
    { id: 'far', alive: true, x: 5000, y: 5000, archetype: 'fodder' },
    { id: 'near', alive: true, x: 100, y: 140, archetype: 'fodder' }, /* body at y=100, r=8 */
  ];
  check('1a monBlockScan blocks moving deeper into monster body and ignores far monsters',
    monBlockScan(mons, 120, 100, 110, 100, 12, () => false, {}) === true
    && monBlockScan(mons, 110, 100, 125, 100, 12, () => false, {}) === false
    && monBlockScan([mons[0]], 120, 100, 110, 100, 12, () => false, {}) === false);

  const pushed = monPushOut(mons, 105, 100, 12, () => false, {});
  check('1b monPushOut nudges overlapping player outward', Array.isArray(pushed) && pushed[0] > 105);

  check('1c hasNearbyLiveMonster respects radius and dead/zero-hp monsters',
    hasNearbyLiveMonster(mons, 100, 140, 50) === true
    && hasNearbyLiveMonster(mons, 0, 0, 50) === false
    && hasNearbyLiveMonster([{ alive: true, curHp: 0, x: 0, y: 0 }], 0, 0, 50) === false);

  check('1d hasMonsterUnderRect detects screen-projected monster body inside rect',
    hasMonsterUnderRect(mons, { l: 90, r: 110, t: 90, b: 110 }, 0, 0, 1, 1, (m) => m.y - 40) === true
    && hasMonsterUnderRect(mons, { l: 0, r: 10, t: 0, b: 10 }, 0, 0, 1, 1, (m) => m.y - 40) === false);

  const loot = [{ id: 1, keep: true }, { id: 2, keep: false }, { id: 3, keep: true }];
  const ref = loot;
  compactGroundLoot(loot, (it) => it.keep);
  check('1e compactGroundLoot compacts in place preserving array identity',
    loot === ref && loot.length === 2 && loot[0].id === 1 && loot[1].id === 3);
}

/* ── 2. teachRoute4 4-cell ring cache (TRAPS §343) ── */
{
  const ring = [];
  let calls = 0;
  const compute = () => ({ id: ++calls });
  const S1 = { currentZone: 'wheel', player: { x: 100, y: 100 } };
  const S2 = { currentZone: 'wheel', player: { x: 200, y: 100 } };
  const a1 = teachRoute4(ring, S1, 'q1', 1000, compute);
  const b1 = teachRoute4(ring, S2, 'q1', 1016, compute);
  const a2 = teachRoute4(ring, S1, 'q1', 1032, compute);
  const b2 = teachRoute4(ring, S2, 'q1', 1048, compute);
  const a3 = teachRoute4(ring, S1, 'q2', 1064, compute); /* tracked quest changed */
  const a4 = teachRoute4(ring, S1, 'q2', 2500, compute); /* TTL expired */
  check('2a teachRoute4 holds 4 distinct cells without thrashing on 2-cell alternation',
    a1 === a2 && b1 === b2 && calls === 4 && a3.id === 3 && a4.id === 4, { calls, a1, a2, b1, b2, a3, a4 });
}

/* ── 3. framePacer zero-alloc every() and O(k) swing hit clear ── */
{
  const p = makeFramePacer();
  check('3a framePacer.every() matches read().every', p.every() === p.read().every);

  const ch = rd('src/game/combatHelpers.js');
  const i0 = ch.indexOf('const _swingHits = new WeakMap();');
  const i1 = ch.indexOf('export function isPlayerDead', i0);
  const pair = i0 >= 0 && i1 > i0 ? new Function(ch.slice(i0, i1) + '\nreturn { trackSwingHit, clearSwingHitFlags };')() : null;
  const S = {};
  const m1 = { _hitThisSwing: false }, m2 = { _hitThisSwing: false };
  if (pair) { m1._hitThisSwing = true; pair.trackSwingHit(S, m1); m2._hitThisSwing = true; pair.trackSwingHit(S, m2); }
  const before = m1._hitThisSwing && m2._hitThisSwing;
  if (pair) pair.clearSwingHitFlags(S);
  check('3b trackSwingHit + clearSwingHitFlags resets all marked entities in O(hits)',
    !!pair && before && m1._hitThisSwing === false && m2._hitThisSwing === false);
}

/* ── 4. System wiring invariants ── */
{
  const desk = rd('src/ui/deskTeach.js');
  const gf = rd('src/ui/mobile/gearFlash.js');
  const gt = rd('src/ui/mobile/dash/GearTab.jsx');
  const wm = rd('src/rendering/systems/wheelMinimap.js');
  const mm = rd('src/rendering/systems/minimapRenderer.js');
  const css = rd('src/styles/game.css');

  check('4a wire system has no remaining linear S.monsters.find scans',
    findIn('wire', /\(S\.monsters \|\| \[\]\)\.find\(/).length === 0);
  check('4b monsters system routes melee hit flags through trackSwingHit',
    findIn('monsters', /trackSwingHit\(S, m\)/).length === 1
    && findIn('monsters', /trackSwingHit\(S, npc\)/).length === 1
    && findIn('monsters', /trackSwingHit\(S, o\)/).length === 1);
  check('4c ui system uses compactGroundLoot instead of S.groundLoot = S.groundLoot.filter',
    findIn('ui', /compactGroundLoot\(S\.groundLoot/).length >= 1
    && findIn('ui', /S\.groundLoot = S\.groundLoot\.filter/).length === 0);
  check('4d deskTeach hoists canvas getBoundingClientRect via toScreen(S) projector',
    /if \(wx === undefined\) return \{ left: cr\.left/.test(desk) && /const proj = toScreen\(S\)/.test(desk));
  check('4e gearFlash checks pending flags before DOM querySelectorAll',
    /if \(w\.melee \|\| w\.shield \|\| w\.bow \|\| w\.staff\)/.test(gf));
  check('4f GearTabDeferred passes individual deferred props so memo can bail out',
    /useDeferredValue\(props\.R\)/.test(gt) && /useDeferredValue\(props\.desk\)/.test(gt));
  check('4g wheelMinimap avoids delete on partyMarks and caches questRoutePoint via teachRoute4',
    !/delete m\.mx/.test(wm) && /teachRoute4\(/.test(wm) && /teachRoute4\(/.test(mm));
  const scrimAt = css.indexOf('\n.bt-npcdlg-scrim{');
  const scrimBlock = scrimAt >= 0 ? css.slice(scrimAt, css.indexOf('}', scrimAt) + 1) : '';
  check('4h game.css preserves .bt-npcdlg-scrim backdrop blur (TRAPS §350) while compositing bt-intro-indet',
    /backdrop-filter:blur\(2px\)/.test(scrimBlock) && /@keyframes bt-intro-indet\{0%\{transform:translateX/.test(css));
}

console.log('\nloop-ui-hotpaths: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

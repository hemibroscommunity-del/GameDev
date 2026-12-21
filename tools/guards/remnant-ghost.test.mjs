/* ═══ v2.3.7112: NO PAGE-MADE REMAINS WHERE THE WORKER DEALS THE LOOT ═══
 *
 * The owner, 2026-12-08: "Once I try to claim reward from first quest from
 * mayor bro it doesn't complete and gets stuck in a loop of claiming with
 * nothing going to my inventory."  Under S._serverLoot the worker's
 * loot_drop is a kill's remains pile; the page still made a second one of
 * its own, with no lootId, in two places (combatHelpers.js
 * dropLocalRemnantOnce: a monster at 0 hp before the worker's kill; the
 * tick's alive->dead edge in wsClient.js), and groundLoot.js's legacy pickup
 * put its remnant into the page's bag, which the worker never held.  The
 * page read 4 slime remnants and offered the Mayor's Claim; the worker held
 * 3 and refused (quests.js _collectHeld); its echo carries no bag, so the
 * Claim came back for ever (reproduced on a real page: a page-made pile at
 * the Mayor, worker 3, page 4, two Claims refused).
 *
 *   1. dropLocalRemnantOnce, played (its own source, its two helpers
 *      stubbed): under S._serverLoot no pile and the monster unmarked;
 *      without it one pile, once (v2.3.2233's rule kept).
 *   2. the tick's alive->dead pile in wsClient.js asks !S._serverLoot.
 *   3. gameEvents.js's monster_kill pile still asks it (the rule both copy).
 *
 * Break proofs (each planted in a copy and seen red): the new return taken
 * out of dropLocalRemnantOnce -> 1; `!S._serverLoot && ` taken out of the
 * tick's test -> 2. */
import { readFileSync } from 'node:fs';
import { isRemnantSkull, localSkull } from '../../src/data/monsterVariants.js';
import { readSystem } from './lib/filesOf.mjs';

const ROOT = new URL('../../', import.meta.url);
const src = (p) => readFileSync(new URL(p, ROOT), 'utf8');
/* the wire's files read by system, never by a big file's path (tests-by-system) */
const wire = [...readSystem('wire', { only: /\.jsx?$/ }).values()].join('\n');
let failed = 0;
const check = (name, ok, detail) => {
  if (ok) console.log('PASS', name);
  else { failed++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 300) : ''); }
};

/* 1 */
{
  const ch = src('src/game/combatHelpers.js');
  const m = /export function dropLocalRemnantOnce\(S, m\) \{[\s\S]*?\n\}\n/.exec(ch);
  check('1. dropLocalRemnantOnce is found in combatHelpers.js', !!m);
  if (m) {
    const body = m[0].replace(/^export /, '');
    // eslint-disable-next-line no-new-func
    const make = new Function('isRemnantSkull', 'rollMonsterShard', 'localSkull', body + '\nreturn dropLocalRemnantOnce;');
    const drop = make(isRemnantSkull, () => null, localSkull);
    const mon = () => ({ type: 'blueSlime', x: 100, y: 100 });
    const wheel = { currentZone: 'wheel', groundLoot: [] };
    check('1. a local hard-shell spawn leaves no phantom remains',
      !drop(wheel, { type: 'bogLurker', home: 'mist', id: 'wm-mist-4' }) && !wheel.groundLoot.length);
    const Sw = { groundLoot: [], _serverLoot: true }, mw = mon();
    const r1 = drop(Sw, mw);
    check('1. under S._serverLoot: no page-made pile, the monster left unmarked', r1 === false && Sw.groundLoot.length === 0 && !mw._localRemnantDropped, { r1, n: Sw.groundLoot.length });
    const Sl = { groundLoot: [] }, ml = mon();
    const a = drop(Sl, ml), b = drop(Sl, ml);
    check('1. without it (an older worker, a zone it does not model): one pile, once', a === true && b === false && Sl.groundLoot.length === 1 && Sl.groundLoot[0].skull === 'blueSlime', { a, b, n: Sl.groundLoot.length });
  }
}

/* 2 */
{
  const ws = wire;
  check('2. the tick\'s alive->dead remains pile asks !S._serverLoot',
    /if \(!S\._serverLoot && !localM\._lootDropped && S\.groundLoot && isRemnantSkull\(localM\.type\)\)/.test(ws)
      && !/if \(!localM\._lootDropped && S\.groundLoot && isRemnantSkull\(localM\.type\)\)/.test(ws));
}

/* 3 */
{
  const ge = wire;
  check('3. monster_kill\'s local pile still waits on !S._serverLoot', /if \(!S\._serverLoot\) \{\s*var _lootId = 'mk-' \+ payload\.monsterId;/.test(ge));
}

if (failed) { console.log(`remnant-ghost: ${failed} FAILED`); process.exit(1); }
console.log('remnant-ghost: all held');

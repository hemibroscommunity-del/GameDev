/* ═══ v2.3.6982: SIX POINTS A LEVEL, ONE POT -- THE PAGE (card PTS PR 3) ═══
 *
 * docs/specs/six-points.md (g) 2.  The worker (PR 2) mints six FREE points a
 * level of YOUR level, stamped to the weapon that went up; the page reads
 * them only against a worker that says so (caps.sixPoints).  Here, not in
 * server/test (no worker code: the worker's spend is played against the
 * page's draft in mirror-audit 12b).
 *
 *   1. src/data/prog3.js: the readers bound a part by the whole, read nothing
 *      without the cap, and fold a weapon's own pot (never another's) into
 *      its count and every weapon's into the character's.
 *   2. src/game/sixPoints.js: the pot's lines (a weapon's lane its own, the
 *      body every weapon's), the header words, the banner's gain.
 *   3. The wiring: the cap's one setter in wsClient, the stamps of both
 *      events, the banner's caption reading the gain, the dashboard's badges.
 *
 * THE CARD'S DODGES, each PLANTED here against its check (part 2): a plant
 * that stays green fails the suite.
 *   D1 `free` shown with the cap off
 *   D2 the + of a lower weapon lit by `free` (another weapon's pot)
 *   D3 the banner reading the old pools (pool / shared) for its gain
 *   D4 the pot said twice (a weapon's lane listing another weapon's pot) */
import { readFileSync } from 'node:fs';
import * as P3 from '../../src/data/prog3.js';
import * as SIX from '../../src/game/sixPoints.js';
import { SAY } from '../../src/data/say/sixPoints.js';

const ROOT = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
let failed = 0;
const check = (name, ok, detail) => {
  if (ok) console.log('PASS', name);
  else { failed++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 400) : ''); }
};

const rpg = (o) => ({ activeSlot: o.slot || 'melee', prog3: { sk: { sword: { level: 9 }, bow: { level: 4 }, staff: { level: 1 } },
  pool: o.pool || 0, poolBy: o.poolBy || { sword: 0, bow: 0, staff: 0 }, shared: o.shared || 0, free: o.free, freeBy: o.freeBy } });

/* the real rules, and the plants that write each dodge */
const REAL = {
  freeBy: (R, c) => P3.prog3FreeBy(R, c),
  laneCount: (R, c) => P3.prog3PoolFor(R, c),
  bodyCount: (R) => P3.prog3PoolShared(R),
  potLines: SIX.potLines,
  levelPotGain: SIX.levelPotGain,
};

function suite(X, quiet) {
  const res = Object.create(null);
  const t = (id, ok) => { res[id] = !!ok; };
  P3.setProg3SharedEnabled(true);
  /* D1: the cap off, the page is today's two pots */
  P3.setSixPointsEnabled(false);
  const A = rpg({ poolBy: { sword: 0, bow: 3, staff: 0 }, pool: 3, shared: 2, free: 12, freeBy: { sword: 12, bow: 0, staff: 0 } });
  t('D1', X.freeBy(A, 'sword') === 0 && X.laneCount(A, 'sword') === 0 && X.laneCount(A, 'bow') === 3 && X.bodyCount(A) === 2
    && X.levelPotGain(P3.isSixPointsEnabled(), 'sword', { sword: 6 }, { freeBy: { sword: 12 } }) === 0);
  /* D2: the cap on, a weapon's count is its own pot, the body every weapon's */
  P3.setSixPointsEnabled(true);
  t('D2', X.freeBy(A, 'sword') === 12 && X.laneCount(A, 'sword') === 12 && X.laneCount(A, 'bow') === 3 && X.laneCount(A, 'staff') === 0
    && X.bodyCount(A) === 2 + 12);
  /* the whole bounds its parts (a forged part above the whole buys nothing at the worker) */
  const F = rpg({ free: 2, freeBy: { sword: 50, bow: 0, staff: 0 } });
  t('whole', X.freeBy(F, 'sword') === 2 && X.laneCount(F, 'sword') === 2);
  /* D3: the banner's gain is the weapon's free points' rise, whatever pool and shared say */
  t('D3', X.levelPotGain(true, 'sword', { sword: 6, bow: 0, staff: 0 }, { pool: 0, shared: 0, free: 12, freeBy: { sword: 12, bow: 0, staff: 0 } }) === 6
    && X.levelPotGain(true, 'bow', { sword: 6, bow: 0, staff: 0 }, { pool: 3, shared: 3, poolBy: { bow: 3 }, free: 6, freeBy: { sword: 6, bow: 0, staff: 0 } }) === 0
    && X.levelPotGain(true, 'sword', null, { pool: 3, shared: 3 }) === 0);
  /* D4: one pot, said once in its own weapon's lane; the body lists every weapon's */
  const L1 = X.potLines('bow', { sword: 6, bow: 0, staff: 0 });
  const L2 = X.potLines('body', { sword: 6, bow: 4, staff: 0 }, { sword: 6, bow: 1, staff: 0 });
  t('D4', L1.length === 0 && L2.length === 2 && L2[0].cat === 'sword' && L2[0].after === null && L2[1].cat === 'bow' && L2[1].n === 4 && L2[1].after === 1
    && X.potLines('sword', { sword: 6 }).length === 1);
  P3.setSixPointsEnabled(false);
  P3.setProg3SharedEnabled(false);
  if (!quiet) for (const id of Object.keys(res)) check('part 1: ' + id, res[id]);
  return res;
}

// ── 1. the real rules ──
suite(REAL, false);
check('the header words: "6 points: Character or Melee", one point said as one',
  (() => { const h = SIX.potHead('sword', 6); const o = SIX.potHead('bow', 1);
    return h && h.key === 'sixPoints.head' && SAY[h.key].replace('{n}', h.n).replace('{w}', 'Melee') === '6 points: Character or Melee'
      && o.key === 'sixPoints.headOne' && SIX.potHead('sword', 0) === null && SIX.potHead('body', 6) === null; })());
check('the banner\'s words: "+6 points"; none at 0 (the caption as before)',
  SIX.potGainWords(6).key === 'sixPoints.gain' && SAY['sixPoints.gain'].replace('{n}', 6) === '+6 points' && SIX.potGainWords(0) === null);

// ── 2. the plants: each dodge turns its own check red ──
const PLANTS = [
  ['D1', { ...REAL, freeBy: (R, c) => { const p = R.prog3; return Math.min(p.free, p.freeBy[c]); } }],
  ['D2', { ...REAL, laneCount: (R, c) => P3.prog3PoolBy(R, c) + P3.prog3Free(R) + P3.prog3PoolAny(R) }],
  ['D3', { ...REAL, levelPotGain: (on, s, b, p) => (on ? (Number(p.pool) || 0) + (Number(p.shared) || 0) : 0) }],
  ['D4', { ...REAL, potLines: (lane, free) => SIX.potLines('body', free) }],
];
for (const [id, X] of PLANTS) {
  const r = suite(X, true);
  check('plant ' + id + ' turns its check red', r[id] === false, r);
}

// ── 3. the wiring ──
{
  const ws = read('src/networking/wsClient.js');
  check('wsClient: the cap\'s one setter, from caps.sixPoints',
    (ws.match(/setSixPointsEnabled\(/g) || []).length === 1 && /setSixPointsEnabled\(!!\(S\._serverCaps && S\._serverCaps\.sixPoints\)\)/.test(ws));
  check('wsClient: prog3_level and prog3_allocated stamp free and freeBy',
    /S\.rpg\.prog3\.free = p3l\.free/.test(ws) && /S\.rpg\.prog3\.freeBy = p3l\.freeBy/.test(ws)
      && /S\.rpg\.prog3\.free = p3a\.free/.test(ws) && /S\.rpg\.prog3\.freeBy = p3a\.freeBy/.test(ws));
  /* the gain is read BEFORE the stamp (after it, the rise is always 0) */
  const gi = ws.indexOf('levelPotGain(isSixPointsEnabled()'), si = ws.indexOf('S.rpg.prog3.freeBy = p3l.freeBy');
  check('wsClient: the banner\'s gain read before freeBy is stamped, and carried on the level-up message',
    gi > 0 && si > gi && /pot: p3Pot \|\| 0/.test(ws));
  const lb = read('src/ui/LevelUpBurst.jsx');
  check('LevelUpBurst: the combat caption says the gain (potSuffix(msg.pot))', /potSuffix\(msg\.pot\)/.test(lb));
  check('the badges: the total adds prog3Free, a weapon\'s chip its own prog3FreeBy',
    /prog3Pool\(R\) \+ prog3Shared\(R\) \+ prog3Free\(R\)/.test(read('src/ui/mobile/sheet/heroModel.js'))
      && /prog3PoolBy\(R, p3cat\) \+ prog3FreeBy\(R, p3cat\)/.test(read('src/ui/mobile/dash/combatSkill.js')));
}

if (failed) { console.log(`six-points-page: ${failed} FAILED`); process.exit(1); }
console.log('six-points-page: all held');

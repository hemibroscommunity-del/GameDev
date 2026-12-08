/* ═══ v2.3.6982: SIX POINTS A LEVEL, ONE POT -- THE PAGE (card PTS PR 3) ═══
 *
 * docs/specs/six-points.md (g) 2.  The worker (PR 2) mints six FREE points a
 * level of YOUR level, stamped to the weapon that went up; the page reads
 * them whenever the worker's block carries them (v2.3.6982, sitting 81's
 * hold: `sixpoints: false` leaves the dealt points spendable at the worker,
 * so the page shows them; an older worker sends none).  Here, not in
 * server/test (no worker code: the worker's spend is played against the
 * page's draft in mirror-audit 12b).
 *
 *   1. src/data/prog3.js: the readers bound a part by the whole, read none
 *      from an older worker's block, and fold a weapon's own pot (never another's) into
 *      its count and every weapon's into the character's.
 *   2. src/game/sixPoints.js: the pot's lines (a weapon's lane its own, the
 *      body every weapon's), the header words, the banner's gain.
 *   3. The stamps of both events (stampPoints: the banner's gain read
 *      before the stamp), the banner's caption, the dashboard's badges.
 *
 * THE CARD'S DODGES, each PLANTED here against its check (part 2): a plant
 * that stays green fails the suite.
 *   D1 the dealt pot hidden with the cap off (the kill switch strands every
 *      point: sitting 81's hold; was "`free` shown with the cap off")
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
  /* D1: the cap off (v2.3.6982, sitting 81's hold): an older worker's block
     (no `free`) is today's two pots; a block carrying the dealt pot reads it
     (the worker spends it whatever `sixpoints` says); the banner says no gain */
  P3.setSixPointsEnabled(false);
  const A = rpg({ poolBy: { sword: 0, bow: 3, staff: 0 }, pool: 3, shared: 2, free: 12, freeBy: { sword: 12, bow: 0, staff: 0 } });
  const A0 = rpg({ poolBy: { sword: 0, bow: 3, staff: 0 }, pool: 3, shared: 2 });
  t('D1', X.freeBy(A0, 'sword') === 0 && X.laneCount(A0, 'sword') === 0 && X.laneCount(A0, 'bow') === 3 && X.bodyCount(A0) === 2
    && X.freeBy(A, 'sword') === 12 && X.laneCount(A, 'sword') === 12 && X.laneCount(A, 'bow') === 3 && X.bodyCount(A) === 2 + 12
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
  ['D1', { ...REAL, freeBy: (R, c) => (P3.isSixPointsEnabled() ? P3.prog3FreeBy(R, c) : 0),   /* the old gate (v2.3.6982) */
    laneCount: (R, c) => P3.prog3PoolBy(R, c) + (P3.isSixPointsEnabled() ? P3.prog3FreeBy(R, c) : 0) + P3.prog3PoolAny(R),
    bodyCount: (R) => P3.prog3Shared(R) + (P3.isSixPointsEnabled() ? P3.prog3Free(R) : 0) + P3.prog3PoolAny(R) }],
  ['D2', { ...REAL, laneCount: (R, c) => P3.prog3PoolBy(R, c) + P3.prog3Free(R) + P3.prog3PoolAny(R) }],
  ['D3', { ...REAL, levelPotGain: (on, s, b, p) => (on ? (Number(p.pool) || 0) + (Number(p.shared) || 0) : 0) }],
  ['D4', { ...REAL, potLines: (lane, free) => SIX.potLines('body', free) }],
];
for (const [id, X] of PLANTS) {
  const r = suite(X, true);
  check('plant ' + id + ' turns its check red', r[id] === false, r);
}

// ── 3. the stamps (wsClient's prog3_level and prog3_allocated call stampPoints) ──
{
  const p3 = { pool: 1, poolBy: { sword: 1 }, shared: 2, free: 6, freeBy: { sword: 6, bow: 0, staff: 0 } };
  const gain = SIX.stampPoints(p3, { skill: 'sword', pool: 1, poolBy: { sword: 1 }, shared: 2, free: 12, freeBy: { sword: 12, bow: 0, staff: 0 } }, true);
  check('stampPoints: the gain read before the stamp (+6), then every field stamped', gain === 6 && p3.free === 12 && p3.freeBy.sword === 12 && p3.shared === 2, { gain, p3 });
  const old = { pool: 3, poolBy: { sword: 3 }, shared: 3 };
  const g2 = SIX.stampPoints(old, { skill: 'sword', pool: 6, poolBy: { sword: 6 }, shared: 6 }, false);
  check('stampPoints: an older worker\'s message (no free) stamps what it carries, no pot, no gain', g2 === 0 && old.pool === 6 && old.shared === 6 && !('free' in old), old);
  const ack = { pool: 0, free: 6, freeBy: { sword: 6 } };
  check('stampPoints: an ack (no skill) stamps, never a gain', SIX.stampPoints(ack, { free: 5, freeBy: { sword: 5 } }, true) === 0 && ack.free === 5);
}
// ── 3b. v2.3.6995 (card PTS; the owner, 2026-12-08: "Do yes share points pot"): the pot said on screen ──
{
  const R = rpg({ free: 138, freeBy: { sword: 138, bow: 0, staff: 0 } });
  const cats = SIX.potTabCats((c) => P3.prog3FreeBy(R, c));
  check('potTabCats: Sunburn\'s 138 in the sword: the tab names Melee alone', cats.length === 1 && cats[0] === 'sword', cats);
  const R2 = rpg({ free: 9, freeBy: { sword: 6, bow: 3, staff: 0 } });
  const c2 = SIX.potTabCats((c) => P3.prog3FreeBy(R2, c));
  check('potTabCats: two weapons holding some, in POT_WEAPONS order', c2.join() === 'sword,bow', c2);
  check('potTabCats: none held (an older worker\'s block): empty, "Unspent Points" as before', SIX.potTabCats((c) => P3.prog3FreeBy(rpg({}), c)).length === 0);
  check('potTabCats: a reader that throws or is missing: empty, no throw', SIX.potTabCats(() => { throw new Error('x'); }).length === 0 && SIX.potTabCats(null).length === 0);
  const he = read('src/ui/mobile/sheet/HeroExpanded.jsx'), sw = read('src/ui/mobile/sheet/statWindow.jsx');
  check('the Points tab draws the pot\'s words as a visible line under the grid (data-points-pot, potWords)',
    /\{potWords\.length > 0 && \(\s*<div data-points-pot/.test(he) && /\{potWords\.join\(/.test(he));
  check('the stat window\'s character tab is named by sharedTabLabel(R) (potTabCats)',
    /label: sharedTabLabel\(R\)/.test(sw) && /potTabCats\(\(c\) => prog3FreeBy\(R, c\)\)/.test(sw));
}
// ── 4. the wiring by reading (small files only: the connection is played above) ──
{
  check('LevelUpBurst: the combat caption says the gain (potSuffix(msg.pot))', /potSuffix\(msg\.pot\)/.test(read('src/ui/LevelUpBurst.jsx')));
  check('the badges: the total adds prog3Free, a weapon\'s chip its own prog3FreeBy',
    /prog3Pool\(R\) \+ prog3Shared\(R\) \+ prog3Free\(R\)/.test(read('src/ui/mobile/sheet/heroModel.js'))
      && /prog3PoolBy\(R, p3cat\) \+ prog3FreeBy\(R, p3cat\)/.test(read('src/ui/mobile/dash/combatSkill.js')));
}

if (failed) { console.log(`six-points-page: ${failed} FAILED`); process.exit(1); }
console.log('six-points-page: all held');

/* ═══ THE MEMORY BUDGET, CHECKED ON EVERY PR (v2.3.3101) ═══
 *
 * Owner, 2026-10-06, after the memory work (docs/MEMORY-PLAN.md) had halved
 * what the page holds: "if I add new features going forward how do I know I
 * won't ruin the memory saving system?" -- and then "Yes all 3": this check on
 * every PR (.github/workflows/memory.yml), the rule in CLAUDE.md (Conventions,
 * "Memory is budgeted"), and the eight-land tour (mp-memledger) on a button.
 *
 * A phone (390 x 844, dpr 3) plays the game as a player gets it, and what the
 * page holds is read (memprobe.mjs, after forced GCs -- the tour's own ruler)
 * at seven stops:
 *   1. BroTown, on arrival;
 *   2. a fight at the Flame Fields' inner end -- where the owner's screen went
 *      black (v2.3.3017) -- the monsters' looks loaded and swings landing;
 *   3. home again, once those looks have been let go (10 s after the last
 *      monster wearing one was within 3,600 px: wheelMonsterArt.js);
 *   4-7. the same trip twice more.
 * A standing stop (1, 3, 5, 7) is read once the page is back from any rejoin
 * (v2.3.7044) and the ground has stopped (v2.3.5005), and says what the
 * pictures' pack queue still held (v2.3.7191, packQueue.mjs: the arrival's
 * buffers are judged without it): what the page HOLDS standing there, not
 * what was still on its way on that runner.
 * Then:
 *   - each kind of memory's HIGHEST reading must be within its line in
 *     tools/qa/mp/memory-budget.mjs;
 *   - the third trip must end where the second did, within TRIP_GROWTH: a
 *     leak grows trip over trip.  Not the first against the second: the first
 *     two trips fill caches that then hold (measured: the GPU's canvases +2.3
 *     MB on the first, +5.1 on the second -- text and hit-chip pages, 1024 x
 *     256 and the like -- and nothing on the third).
 *     v2.3.3310: and the GPU's growth on the third trip leaves out pictures
 *     made BEFORE the second trip ended and drawn for the first time since
 *     (each texture's uid says when its picture was made: __btGpuTex) -- a
 *     body strip loaded behind the loading screen goes up to the graphics chip
 *     the first time it is drawn, a jog to the north-east the fight first
 *     needed on the third trip, and it stays there by design.  That is not
 *     something the trip made, and which trip first draws it is luck: #936
 *     and #937 went red at +4.1/+4.2 on main's own code that way.  The line
 *     says how much was such first draws.  (The other part of those reds was
 *     a real waste, fixed in effectsRenderer: every townsperson's last speech
 *     bubble kept its picture, 1 MB on a 3x phone, while hidden.)
 * The GPU is read twice at every stop: as it is (the budget -- a phone holds
 * what it drew in the last minute too), and as Pixi's own collector leaves it
 * a minute later (`settled`: every texture not drawn in the last 2 s aged 61 s
 * and the collector run -- pixi 8.17 unloads what may be collected after 60 s
 * unused, and uploads it again when drawn); the trip-over-trip check reads
 * the settled figure, which does not depend on when the collector last ran.
 * A failure names the line, what was read, the budget and what to do.
 *
 * The player is untouchable (the worker's dev god mode, 8 min, armed again
 * every 2 s since v2.3.3656: a rejoin makes the worker's player state afresh)
 * so no death trip lands in the middle of a reading, and a Control press every
 * 20 s keeps the idle logout away (as mp-wheeldeep).  Each stop's label names
 * any rejoin, death or reload since the stop before (the game's crash log).
 *
 * Results: tools/qa/mp/out/membudget.json (every stop, the biggest canvases by
 * size, the workers).  QA_MB_QUERY adds a URL switch, to see the check catch a
 * real regression: `gpucopies` keeps the gear strips' and the damage font's
 * canvases (v2.3.3088), ~25 MB -- `canvases` goes red; `musicdecode` decodes
 * the music again (as before v2.3.3073), ~63 MB -- `sound` goes red.
 *
 * v2.3.5242 (card P, the asset door's measure): QA_MB_ROWS=1 takes, at each
 * of the three fights and nowhere else, EVERY row of what the page holds
 * (memprobe.mjs sample(label, { rows: true })): each texture on the chip,
 * each picture in the page, the colour numbers kept, each decoded sound by
 * its file, the atlas's rows.  They go into membudget.json's fight stops
 * (`rows`), read after the same two collections as the lines, and
 * tools/assets/fightmb.mjs turns three runs of them into the census by
 * family (docs/plan/census/assets.md).  Without QA_MB_ROWS the check reads
 * exactly what it read before: it runs on every PR.
 */
import * as H from './harness.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MEM_INIT, memSampler } from './memprobe.mjs';
import { MEMORY_BUDGET, judgeLines } from './memory-budget.mjs';   /* v2.3.6506: judgeLines (card PH, the sitting-59 mend) */
import { buffersOwn, packLook, packOut, packSaid, packWords } from './packQueue.mjs';   /* v2.3.7191: what the pictures' pack queue still holds at a standing stop (card PERF PR 12) */
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const QUERY = process.env.QA_MB_QUERY || '';
/* v2.3.5242: every row at the fights, for the asset door's census (header) */
const ROWS = process.env.QA_MB_ROWS === '1';
const FIGHT_MS = 10000;
/* v2.3.3644: a trip that ends further than this from the fight's spot never
   reached the fight (the fight looks for a monster within 900 px) */
const REACH_PX = 400;
const HOME_MS = 14000;
/* v2.3.3656: how long a stop waits for the Wheel's monster looks to load at
   the fight and to be let go at home (wheelMonsterArt.js, __btWheelArt) */
const LOOKS_MS = 45000;

/* how much the third trip may end above the second, per line, in MB: a
   reading's own noise run to run on one build, well under any leak worth a
   black screen.  Measured over six runs on main (2026-10-06): the GPU
   (settled) +1.0 at most, the heap +0.8, the workers +2.0 (the ground
   builder's heap steps by ~2 MB), every other line +0. */
const TRIP_GROWTH = { artCache: 3, gpu: 4, canvases: 3, sound: 1, heap: 3, buffers: 3, workers: 4, total: 21 };   /* v2.3.6502 (card PH PR 3): the total's, the seven's summed */

/* ═══ v2.3.5005: A STANDING STOP READS A GROUND THAT HAS STOPPED ═══
   The ground worker squeezes each swatch picture 3 s after a piece last used
   it (ground-worker.js THE GROUND AT REST): 1 MB unpacked, ~0.3 squeezed.  On
   this box the ground lags the walk (nearly every piece of a trip is asked for
   already on screen), and arriving home it was still laying the town's pieces
   when HOME_MS was up on some trips and not others: the reading swung by up to
   ~4.3 MB with it (six town pictures unpacked or squeezed), and the third trip
   read 4.3 MB above the second for no leak.  So the arrival and each home are
   read once the ground has been quiet -- nothing in flight, no piece back for
   GROUND_QUIET_MS (its 3 s and the squeezing) -- GROUND_WAIT_MS at most; each
   stop says how long it waited and how quiet it was.  The fights are read as
   ever, mid-fight. */
const GROUND_QUIET_MS = 5000;
const GROUND_WAIT_MS = 30000;
async function waitGroundQuiet(P) {
  const t0 = Date.now();
  let q = null;
  for (;;) {
    q = await P.page.evaluate(() => {
      const w = window.__btWorldTrial && window.__btWorldTrial.stats;
      return w ? { loading: w.loading, quietMs: w.lastPieceAt ? Math.round(performance.now() - w.lastPieceAt) : null } : null;
    }).catch(() => null);
    if (!q || (q.loading === 0 && (q.quietMs == null || q.quietMs >= GROUND_QUIET_MS)) || Date.now() - t0 >= GROUND_WAIT_MS) break;
    await P.page.waitForTimeout(500);
  }
  return { ...(q || {}), waitedMs: Date.now() - t0 };
}

/* ═══ v2.3.7191 (card PERF PR 12): ...AND SAYS WHAT THE PICTURES' PACK QUEUE STILL HELD ═══
   Since v2.3.7184 the 256-colour pictures' colour numbers are packed one
   picture at a time (src/rendering/p256.js drainPack: until then, all at
   once), and the arrival, read 20 to 50 s after the world is entered,
   caught that queue wherever the runner had got to in it: its buffers read
   24.6 or 24.7 MB on nine runs before it and 25.3 to 28.6 on twelve
   readings since, the slower the runner the higher, over the line (27.5) on
   #2632's first head twice and on #2639's first attempt.  The numbers and
   the rule are in packQueue.mjs.
   NOTHING WAITS for the queue here, and nothing may: this PR's first mend
   did (27 s at the arrival and 3 s a home on GitHub's runner), the page's
   heap grows as it plays, and every stop after a wait is read that much
   later: the tour's highest heap read 42.1 against its line of 42.0 on that
   mend's own first attempt (TRAPS §353).  So one look at the page's probe,
   straight AFTER a standing stop's reading (`take`, its third word):
     'out'  the arrival: its buffers are judged without the numbers still
            waiting (READ.buffers), and its label gives both figures; its
            TOTAL counts them still (READ.total: they are in the page);
     'say'  a home: read as it is; a queue not empty there is in its label;
     none   a fight: read as ever, mid-fight.
   No budget line changed with this, and no stop is read later than on main.
   Guard: pack-queue. */
const lookPack = (P) => P.page.evaluate(() => {
  const p = window.__btP256 ? window.__btP256() : null, r = window.__btStripRead ? window.__btStripRead() : null;
  return { p: p ? { pack: p.pack } : null, r: r ? { qHi: r.qHi, qLo: r.qLo, qBg: r.qBg, qMask: r.qMask } : null };
}).then((v) => packLook(v && v.p, v && v.r)).catch(() => null);

/* ═══ v2.3.7044: A STANDING STOP IS READ ONCE THE PAGE IS BACK FROM A REJOIN (card TRE part 6) ═══
   The LOOK of 2026-12-04 (docs/plan/debts.md, "the arrival's 11 MB"): on a
   slow runner the page freezes past 5 s on the way in, the game takes it as a
   return and rejoins (wsClient _resumeRecover 'thaw'; every arrival's label
   says "1 rejoin"), and on 17 of 222 arrival readings (12-02 to 12-04) the
   reading came while it was still coming back: canvases 21.2 MB where every
   other reading is 10.x, sound 6.2 where it is 17.7, and both back to the
   usual by the first fight.  Two jobs went red that way (both of their
   attempts), on changes that drew nothing.  So the arrival and each home
   wait, as they wait for the ground, until the page is back: no veil over
   the world (the loading screen's body.bt-intro-up, the reconnect's
   .bt-connect-veil, the hold's .bt-avatar-hold: the sound gate's own three
   reasons, gameDisplay.js THE GATE) and the sound gate open, for
   BACK_QUIET_MS, BACK_WAIT_MS at most.  A stop that had to wait first READS
   the page as it found it (`beforeBack`: its canvases, sound and biggest
   canvases, in membudget.json and a line of the output), judged by no line:
   what a rejoin after a thaw holds on a phone, when memory is tightest, stays
   in sight run to run (the page question). */
const BACK_QUIET_MS = 3000;
const BACK_WAIT_MS = 30000;
const backNow = (P) => P.page.evaluate(() => {
  const b = document.body;
  const veils = [];
  if (b && b.classList && b.classList.contains('bt-intro-up')) veils.push('loading');
  for (let c = b ? b.firstElementChild : null; c; c = c.nextElementSibling) {
    const cl = c.classList;
    if (cl && cl.contains('bt-connect-veil')) veils.push('reconnect');
    if (cl && cl.contains('bt-avatar-hold')) veils.push('hold');
  }
  const A = window.BT_AUDIO;
  const gateClosed = A && typeof A.soundGateClosed === 'function' ? A.soundGateClosed() : null;
  return { veils, gateClosed };
}).catch(() => null);
const isBack = (q) => !!q && q.veils.length === 0 && q.gateClosed !== true;
/* waits until the page has been back BACK_QUIET_MS; `before(q)` is asked
   first when it was not back at the start (the reading as found) */
async function waitBack(P, before) {
  const t0 = Date.now();
  let q = await backNow(P), first = q, beforeBack = null, since = isBack(q) ? Date.now() : 0;
  if (!isBack(q) && before) beforeBack = await before(q);
  while (Date.now() - t0 < BACK_WAIT_MS) {
    if (isBack(q)) { if (!since) since = Date.now(); if (Date.now() - since >= BACK_QUIET_MS) break; } else since = 0;
    await P.page.waitForTimeout(250);
    q = await backNow(P);
  }
  return { back: isBack(q), first, last: q, waitedMs: Date.now() - t0, beforeBack };
}

/* each line of the budget, read off one stop */
const READ = {
  artCache: (s) => s.cache,
  gpu: (s) => s.gpu,
  canvases: (s) => s.canvasMB,
  sound: (s) => s.decodedMB,
  heap: (s) => s.heapMB,
  /* v2.3.7191: less the pictures' numbers still waiting to be packed, at the one stop that leaves them out (the
     arrival: `packOutMB`, set in `take`; PICTURES' PACK QUEUE, above) */
  buffers: (s) => buffersOwn(s.buffersMB, s.packOutMB),
  workers: (s) => (s.workers && s.workers.length
    ? +s.workers.reduce((a, w) => a + (w.heapMB || 0) + (w.buffersMB || 0), 0).toFixed(1) : null),
  /* v2.3.6502 (card PH PR 3): the seven at the same stop, summed -- what the phone holds at once, near the ~250 MB
     its page dies at; null where any of the seven was not read.  v2.3.7191: with the buffers AS READ (`s.buffersMB`):
     the numbers still waiting in the pictures' pack queue are in the page, so they are in its total at every stop,
     the arrival's too (whose own `buffers` figure, just above, is given without them: there the row's seven sum to
     that much less than its total, and the stop's label says how much) */
  total: (s) => { const v = ['artCache', 'gpu', 'canvases', 'sound', 'heap', 'buffers', 'workers'].map((k) => (k === 'buffers' ? s.buffersMB : READ[k](s))); return v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? +v.reduce((a, b) => a + b, 0).toFixed(1) : null; },
};

/* the GPU a minute later, as Pixi's collector would leave it (see the header):
   { mb, uidNow, held: [[uid, MB], ...] } -- v2.3.3310: with every texture
   still held and the uid the next picture made would get */
const settledGpu = (P) => P.page.evaluate(() => {
  const R = window._pixiRenderer && window._pixiRenderer.app && window._pixiRenderer.app.renderer;
  if (!R || !R.texture || !R.gc || !R.gc.run || !window.__btGpuTex) return null;
  const now = R.gc.now != null ? R.gc.now : performance.now();
  for (const src of R.texture.managedTextures || []) {
    if (src && !src.destroyed && src._gcLastUsed >= 0 && now - src._gcLastUsed > 2000) src._gcLastUsed = now - 61000;
  }
  R.gc.run();
  const g = window.__btGpuTex(100000);
  if (!g || typeof g.mb !== 'number') return null;
  return { mb: g.mb, uidNow: typeof g.uidNow === 'number' ? g.uidNow : null,
    held: (g.list || []).filter((r) => typeof r.uid === 'number').map((r) => [r.uid, r.mb]) };
});

/* v2.3.3310: of what the GPU held at `b` and not at `a`, the MB of pictures
   made before `a` was read -- drawn for the first time since (the header).
   null when either reading lacks the uids (an older build's probe). */
const firstDrawsMB = (a, b) => {
  if (!a || !b || typeof a.uidNow !== 'number' || !Array.isArray(a.held) || !Array.isArray(b.held)) return null;
  const before = new Set(a.held.map(([u]) => u));
  let mb = 0;
  for (const [u, m] of b.held) if (u < a.uidNow && !before.has(u)) mb += m;
  return +mb.toFixed(1);
};

const WHAT_TO_DO = 'Find what the change holds first: tools/qa/mp/out/membudget.json lists every stop and the biggest canvases by size, '
  + 'mp-gpuaudit names the textures, mp-memledger tours all eight lands.  If the feature really needs the memory, raise THIS line in '
  + 'tools/qa/mp/memory-budget.mjs in the same PR and say in the PR, in plain words, how many MB and why (CLAUDE.md, "Memory is budgeted").';

/* the nearest live monster, and where the player is */
const near = (P) => P.page.evaluate(() => {
  const S = window._gameState.current;
  if (!S || !S.player) return null;
  let m = null, d = Infinity;
  for (const x of S.monsters || []) {
    if (!x || x.alive === false || x.dead) continue;
    const dd = Math.hypot(x.x - S.player.x, x.y - S.player.y);
    if (dd < d) { d = dd; m = { x: x.x, y: x.y, d: dd }; }
  }
  return { px: S.player.x, py: S.player.y, m };
});

/* v2.3.3656: wait until the Wheel's monster looks (__btWheelArt: how many
   ready, how many loading) pass `ok`, at most `ms`; the last reading, or null
   on a build without the probe */
async function waitLooks(P, ok, ms) {
  const t0 = Date.now();
  let a = null;
  while (Date.now() - t0 < ms) {
    a = await P.page.evaluate(() => (window.__btWheelArt ? window.__btWheelArt() : null)).catch(() => null);
    if (!a || ok(a)) return a;
    await P.page.waitForTimeout(500);
  }
  return a;
}

/* a finger on an element: touchstart, then touchend (mp-firefight) */
const tapSel = (P, sel, id, fx = 0.5, fy = 0.5) => P.page.evaluate(({ sel, id, fx, fy }) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const b = el.getBoundingClientRect(), x = b.left + b.width * fx, y = b.top + b.height * fy;
  const mk = (t) => new TouchEvent(t, { bubbles: true, cancelable: true,
    touches: t === 'touchend' ? [] : [new Touch({ identifier: id, target: el, clientX: x, clientY: y })],
    changedTouches: [new Touch({ identifier: id, target: el, clientX: x, clientY: y })] });
  el.dispatchEvent(mk('touchstart'));
  el.dispatchEvent(mk('touchend'));
  return true;
}, { sel, id, fx, fy });

/* hold the keys that walk toward (dx, dy) for ms */
async function stepToward(P, dx, dy, ms) {
  const keys = [];
  if (dy < -12) keys.push('w'); else if (dy > 12) keys.push('s');
  if (dx < -12) keys.push('a'); else if (dx > 12) keys.push('d');
  for (const k of keys) await P.page.keyboard.down(k);
  await P.page.waitForTimeout(ms);
  for (const k of keys) await P.page.keyboard.up(k);
}

/* a short fight: walk to the nearest monster and swing at it */
async function fight(P, ms) {
  const t0 = Date.now();
  let swings = 0;
  while (Date.now() - t0 < ms) {
    const s = await near(P).catch(() => null);
    if (!s || !s.m || s.m.d > 900) { await P.page.waitForTimeout(400); continue; }
    if (s.m.d > 70) await stepToward(P, s.m.x - s.px, s.m.y - s.py, Math.min(450, 60 + s.m.d * 1.2));
    else {
      if (await tapSel(P, '[data-joyzone="R"]', 52, 0.5, 0.4)) swings++;
      await P.page.waitForTimeout(220);
    }
  }
  return swings;
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const P = await H.newPlayer(browser, { name: 'membudget', wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', init: MEM_INIT, query: QUERY });
  const out = { query: QUERY, budget: MEMORY_BUDGET, stops: [] };
  let stopAlive = false;
  /* v2.3.3656: WHAT HAPPENED BETWEEN TWO STOPS.  The game's own crash log
     (crashTrap recordCrash prints every entry as "[bt-crash] <kind> <why>")
     and any page load after the first: a rejoin ('resume-resync', a thaw past
     5 s; 'dead-pipe'), a death ('died'), a recovery reload ('auto-reload',
     'watchdog-dark', 'canvas-purge').  #1148's first runs read the fight in
     today's town on two trips of three, with nothing to say why. */
  const trail = [];
  let loaded = false;
  P.page.on('console', (m) => {
    const t = m.text();
    if (/^\[bt-crash\]/.test(t)) trail.push({ at: Date.now(), t: t.replace(/^\[bt-crash\]\s*/, '').slice(0, 160) });
  });
  P.page.on('load', () => { if (loaded) trail.push({ at: Date.now(), t: 'page load (a reload)' }); loaded = true; });
  const KINDS = [['rejoin', /^(resume-resync|dead-pipe|connect-stall)\b/], ['death', /^died\b/],
    ['reload', /^(auto-reload|watchdog-dark|canvas-purge)\b|^page load/]];
  let trailFrom = Date.now();
  const trailSince = () => {
    const seen = trail.filter((e) => e.at >= trailFrom);
    trailFrom = Date.now();
    const n = KINDS.map(([k, re]) => [k, seen.filter((e) => re.test(e.t)).length]);
    return { seen: seen.map((e) => e.t), words: n.filter(([, c]) => c).map(([k, c]) => `${c} ${k}${c === 1 ? '' : 's'}`).join(', ') };
  };
  try {
    await H.enterWorld(P);
    const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
      { timeout: 90000, label: 'into the Wheel' }).catch(() => null);
    rec.ok(`in the Wheel's BroTown${QUERY ? ` (?${QUERY})` : ''} (guard)`, !!ok, ok);
    if (!ok) return;
    const myId = await H.readState(P, (S) => S.myId);
    /* past the Mayor's gate, as the tour does, and untouchable at the fight */
    /* ═══ v2.3.3644: AND THE GATE STAYS OPEN ═══
       The gate (wheelHome.js wheelCommonsGate) reads the page's own
       `rpg._quests.tut_1`, and the worker's first whole player_state replaces
       `_quests` (wsClient) whenever it lands.  On a quick runner that was
       before the flag was set here; on a slow one it came after, the gate held
       the bro on the commons' edge every trip, the hop's 220 tries ran out (4.5
       minutes a trip), no monster was ever near ("0 swings") and the job ran
       past its 20 minutes (#1130's run 816, #1139's 827; #1136's 820 passed
       that way in 18, measuring the commons and not the fight).  And not only
       the first: on #1140's first run the flag was taken 4 times on the first
       trip and 23 on the second, and the gate turned the bro back 2 and 11
       times before it was put back.  So the WORKER is told the quests are done
       (/dev/quests: every quest handed in, no reward paid -- mp-ghostaudit's
       way), and every echo carries tut_1; the flag is still put back whenever
       one takes it away, for a worker that refused. */
    const finished = await H.devOp(wsPort, 'quests', myId).catch((e) => ({ ok: false, error: String(e && e.message || e) }));
    const handedIn = await H.waitFor(P, (S) => !!(S.rpg && S.rpg._quests && S.rpg._quests.tut_1 === 'turnedIn'), (v) => v,
      { timeout: 10000, label: 'the worker\'s quests, handed in' }).catch(() => false);
    console.log(`    the worker's quests handed in: ${finished && finished.ok ? finished.finished : JSON.stringify(finished)}; the page heard: ${!!handedIn}`);
    await P.page.evaluate(() => {
      const keep = () => {
        const S = window._gameState && window._gameState.current, R = S && S.rpg;
        if (!R) return;
        if (!R._quests || typeof R._quests !== 'object') R._quests = {};
        if (!R._quests.tut_1) { R._quests.tut_1 = true; window.__mbGatePutBack = (window.__mbGatePutBack || 0) + 1; }
      };
      keep();
      window.__mbGatePutBack = 0;
      window.__mbGateOpen = setInterval(keep, 100);
    });
    await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 8 }).catch(() => null);
    (async () => {
      while (!stopAlive) {
        await P.page.keyboard.press('Control').catch(() => {});
        for (let i = 0; i < 40 && !stopAlive; i++) await P.page.waitForTimeout(500).catch(() => {});
      }
    })();
    /* ═══ v2.3.3656: AND KEPT UNTOUCHABLE THROUGH A REJOIN ═══
       God mode lives on the worker's player state, in memory (devtools.js),
       and a rejoin makes that state afresh.  A runner drawing a 3x phone in
       software freezes the page past 5 s now and then, the game takes that as
       a return and rejoins (wsClient _resumeRecover 'thaw'), and the level-1
       bro, untouchable no more at the Flame Fields, can die there: on #1148's
       first runs the fight's reading was taken in today's town (a respawn's
       way back) on two trips of three, and a 4x slowed run here rejoined once
       on the way in.  So it is armed again every 2 s, and healed; the trail
       above says in each stop's label when a rejoin, death or reload came. */
    (async () => {
      while (!stopAlive) {
        await H.devOp(wsPort, 'vitals', myId, { heal: true, god: true, godMinutes: 8 }).catch(() => null);
        for (let i = 0; i < 4 && !stopAlive; i++) await P.page.waitForTimeout(500).catch(() => {});
      }
    })();
    await P.page.waitForTimeout(8000);
    const { sample, workers } = await memSampler(P, browser);
    const take = async (label0, opts, pack) => {
      const tr = trailSince();
      const label = label0 + (tr.words ? ` [${tr.words} since the last stop]` : '');
      const s = await sample(label, opts);
      /* v2.3.7191: what the pictures' pack queue still holds, looked at straight AFTER the reading (every picture
         is long read by a standing stop, so the queue only falls: never more than it held when the reading was
         taken) and with no wait (PICTURES' PACK QUEUE, above) */
      if (pack) {
        s.packQueue = await lookPack(P);
        s.packOutMB = pack === 'out' ? packOut(s.packQueue) : 0;
        s.label = label + packWords(pack, s.packQueue, s.buffersMB);
      }
      /* v2.3.7195: count shared rows separately from sources, and watch
         for full-colour fallbacks at the fight and on each return. */
      s.art = await P.page.evaluate(() => {
        const p = window.__btPalette?.(), l = window.__btPaletteLoad?.();
        return { plots: l?.plotRows, rows: p?.rowsUsed, full: p?.rowsFull, rgba: p?.pagesRgba };
      });
      s.trail = tr.seen;
      s.workers = await workers();
      /* v2.3.3717: what the ground worker was asked (ground-worker.js DIET) -- v2.3.5005: and
         its pictures unpacked and squeezed now (`unpacked`, `cold`: said again at rest) */
      s.groundDiet = await P.page.evaluate(() => { const t = window.__btWorldTrial; return t && t.stats ? { diet: t.stats.diet || null, loads: t.stats.loads, maxMs: t.stats.maxMs, sumMs: t.stats.sumMs, popIns: t.stats.popIns, unpacked: t.stats.unpacked, cold: t.stats.cold,
        quietMs: t.stats.lastPieceAt ? Math.round(performance.now() - t.stats.lastPieceAt) : null } : null; }).catch(() => null);
      const sg = await settledGpu(P);
      s.gpuSettled = sg ? sg.mb : null;
      s.gpuUidNow = sg ? sg.uidNow : null;   /* v2.3.3310: for the first draws (firstDrawsMB) */
      s.gpuHeld = sg ? sg.held : null;
      out.stops.push(s);
      /* v2.3.5007: QA_MB_SNAP=0,5,6 (stops by number, 0 arrival, 1-6 the trips'
         fights and homes; `all`) writes a heap snapshot after two collections
         at those stops into QA_MB_SNAPDIR (default the OS temp dir): what the
         heap trim of 2026-11-13 was found with (docs/specs/heap-trim-2026-11-13.md;
         tens of MB each, never in the repo).  A snapshot is taken AFTER the
         stop's reading, so that stop reads as it would; the next ones carry it. */
      if (process.env.QA_MB_SNAP) {
        const want = process.env.QA_MB_SNAP.split(',');
        const idx = String(out.stops.length - 1);
        if (want.includes(idx) || want.includes('all')) {
          const { createWriteStream } = await import('node:fs');
          const { tmpdir } = await import('node:os');
          const cdp = await P.ctx.newCDPSession(P.page);
          await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
          const file = join(process.env.QA_MB_SNAPDIR || tmpdir(), `membudget-stop${idx}.heapsnapshot`);
          const f = createWriteStream(file);
          cdp.on('HeapProfiler.addHeapSnapshotChunk', (e) => f.write(e.chunk));
          await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
          await new Promise((r) => f.end(r));
          await cdp.detach().catch(() => {});
          console.log(`    heap snapshot: ${file}`);
        }
      }
      const row = Object.fromEntries(Object.keys(READ).map((k) => [k, READ[k](s)]));
      console.log(`    ${s.label}: ${Object.entries(row).map(([k, v]) => `${k} ${v}`).join(', ')} (gpu settled ${s.gpuSettled}, art ${JSON.stringify(s.art)})`);
      return s;
    };

    /* v2.3.7044: a standing stop waits for the page back from a rejoin (waitBack, above), and says so */
    const backFirst = async (where) => {
      const wb = await waitBack(P, async (q) => {
        const s0 = await sample(`${where}, as found (${q ? q.veils.join('+') || 'gate shut' : '?'})`);
        return { canvasMB: s0.canvasMB, canvasN: s0.canvasN, canvasTop: s0.canvasTop, soundMB: s0.decodedMB, soundHeld: s0.soundHeld, heapMB: s0.heapMB, found: q };
      });
      if (wb.beforeBack) {
        console.log(`    ${where}: NOT BACK FROM A REJOIN when reached (${JSON.stringify(wb.first)}): as found canvases ${wb.beforeBack.canvasMB} MB `
          + `(the biggest ${JSON.stringify((wb.beforeBack.canvasTop || []).slice(0, 3))}), sound ${wb.beforeBack.soundMB} MB -- judged by no line; back after ${wb.waitedMs} ms (${wb.back ? 'back' : 'STILL NOT BACK'})`);
      }
      return wb;
    };
    const tag = (wb) => (wb.beforeBack ? ` (read once back from a rejoin, ${wb.waitedMs} ms)` : '');

    /* ── the seven stops ── */
    const wb0 = await backFirst('BroTown, on arrival');
    const gq0 = await waitGroundQuiet(P);   /* v2.3.5005 */
    console.log(`    the ground quiet on arrival after ${gq0.waitedMs} ms more (${JSON.stringify(gq0)})`);
    const arrival = await take('BroTown, on arrival' + tag(wb0), undefined, 'out');   /* v2.3.7191: 'out' */
    console.log(packSaid('on arrival', arrival.packQueue, arrival.buffersMB, arrival.packOutMB));
    arrival.groundQuiet = gq0;
    arrival.backFromRejoin = wb0;
    const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const at = WHEEL_SPAWNS.ember.points[0];
    const home = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
    const trips = [];
    for (let k = 1; k <= 3; k++) {
      const t0 = Date.now();
      /* v2.3.3656: by the clock (H.glideTo), ~13 s; hopTo's 42 round trips to
         a busy page took 124-134 s on a runner and the job ran out of time.
         Then the stop waits for the monsters' looks to be in, the reading the
         header asks for, however long a runner takes to decode them. */
      await H.glideTo(P, at[0], at[1] + 40);
      const looks = await waitLooks(P, (a) => a.ready > 0 && a.loading === 0, LOOKS_MS);
      /* v2.3.3644: how close the hop came, and the gate's turnings-back */
      const there = await P.page.evaluate((a) => {
        const S = window._gameState.current;
        return { d: Math.round(Math.hypot(S.player.x - a[0], S.player.y - a[1])), gate: S._wheelGateHits || 0, putBack: window.__mbGatePutBack || 0 };
      }, [at[0], at[1] + 40]);
      const hopS = Math.round((Date.now() - t0) / 1000);
      const swings = await fight(P, FIGHT_MS);
      const atFight = await take(`trip ${k}: a fight at the Flame Fields (${swings} swings; ${there.d} px short after ${hopS} s, `
        + `${looks ? looks.ready : '?'} looks in, the gate ${there.gate}, its flag put back ${there.putBack})`, ROWS ? { rows: true } : undefined);
      atFight.reach = there.d;
      await H.glideTo(P, home.x, home.y);
      await P.page.waitForTimeout(HOME_MS);
      /* v2.3.3656: and home again is once they are let go (the header's stop
         3), not a fixed wait after a trip that now takes a sixth as long */
      await waitLooks(P, (a) => a.ready === 0 && a.loading === 0, LOOKS_MS);
      /* v2.3.7044: and back from any rejoin (waitBack, above) */
      const wb = await backFirst(`trip ${k}: home again`);
      /* v2.3.5005: and once the ground has stopped (A STANDING STOP, above) */
      const gq = await waitGroundQuiet(P);
      console.log(`    trip ${k}: the ground quiet at home after ${gq.waitedMs} ms more (${JSON.stringify(gq)})`);
      const back = await take(`trip ${k}: home again` + tag(wb), undefined, 'say');   /* v2.3.7191: 'say' */
      console.log(packSaid(`trip ${k}, at home`, back.packQueue, back.buffersMB, back.packOutMB));
      back.groundQuiet = gq;
      back.backFromRejoin = wb;
      trips.push({ swings, atFight, back });
    }
    /* v2.3.3644: REACHED it -- a trip held on the commons (above) read the
       commons three times and passed, every line measured but the fight's */
    rec.ok(`the trip reached the fight and came home, three times (${trips.map((t) => t.swings).join(', ')} swings; `
      + `${trips.map((t) => t.atFight.reach).join(', ')} px short of the fight's spot, at most ${REACH_PX})`,
      trips.length === 3 && trips.every((t) => t.atFight.zone === 'wheel' && t.back.zone === 'wheel' && t.atFight.reach <= REACH_PX),
      { zones: trips.map((t) => [t.atFight.zone, t.back.zone, t.atFight.reach]),
        trail: trips.map((t) => [t.atFight.trail, t.back.trail]) });

    /* ── within budget ── */
    /* v2.3.6506: the comparison is memory-budget.mjs judgeLines' (heap-trend.test drives it); each row as it is */
    const judged = judgeLines(out.stops, READ, WHAT_TO_DO);
    const peaks = judged.peaks;
    for (const row of judged.rows) rec.ok(row.name, row.ok, row.detail);
    out.peaks = peaks;
    console.log('    line        highest   budget   room');
    for (const k of Object.keys(READ)) {
      const p = peaks[k], b = MEMORY_BUDGET[k].mb;
      console.log(`    ${k.padEnd(10)} ${String(p ? p.v : '?').padStart(8)} ${String(b).padStart(8)} ${p ? String(+(b - p.v).toFixed(1)).padStart(6) : ''}`);
    }

    /* ── no leak: the third trip ends where the second did ── */
    const a = trips[1].back, b = trips[2].back;
    const at2 = (k, s) => (k === 'gpu' ? s.gpuSettled : READ[k](s));
    const grew = Object.keys(READ).map((k) => ({ k, second: at2(k, a), third: at2(k, b),
      d: +((at2(k, b) || 0) - (at2(k, a) || 0)).toFixed(1), may: TRIP_GROWTH[k] }));
    /* v2.3.3310: the GPU's growth less its first draws of pictures made before
       (the header) is what the trip made and kept */
    const gg = grew.find((g) => g.k === 'gpu');
    const fd = firstDrawsMB({ uidNow: a.gpuUidNow, held: a.gpuHeld }, { held: b.gpuHeld });
    if (gg && fd != null) { gg.firstDraws = fd; gg.made = +(gg.d - fd).toFixed(1); }
    out.tripGrowth = grew;
    const leaks = grew.filter((g) => typeof g.second !== 'number' || typeof g.third !== 'number' || !((g.made != null ? g.made : g.d) <= g.may));
    rec.ok(`the third trip ends where the second did (${grew.map((g) => `${g.k}${g.k === 'gpu' ? ' settled' : ''} ${g.d >= 0 ? '+' : ''}${g.d}`
      + (g.firstDraws != null ? ` -- ${g.firstDraws} of it first draws of pictures made before` : '')).join(', ')} MB)`,
      leaks.length === 0, { leaks, whatToDo: 'Something made on the way out or at the fight is never let go.  mp-memledger tours all eight lands and shows what keeps growing; '
        + 'anything made per zone change, per land or per fight must be destroyed when it goes (CLAUDE.md, "Memory is budgeted").' });

    const pageErrors = P.logs.filter((l) => /pageerror/.test(l));
    rec.ok('no page errors', pageErrors.length === 0, pageErrors.slice(0, 4));
  } finally {
    stopAlive = true;
    writeFileSync(join(OUT, 'membudget.json'), JSON.stringify(out, null, 1));
    await P.ctx.close().catch(() => {});
  }
}

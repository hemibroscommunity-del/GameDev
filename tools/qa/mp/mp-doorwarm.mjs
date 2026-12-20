/* ═══ mp-doorwarm (v2.3.6764, card LOAD-doorwarm): THE WORLD'S PICTURES START AT THE DOOR ═══
 *
 * The owner (2026-12-16): "Go with your recommended" -- the world's picture
 * groups (rendering/preloadAnimations.js WORLD_GROUPS) start on the login
 * screen and in the creator (game/doorWarm.js), not at the tap into the
 * game.  Two new players in the Wheel, one after the other on the same box,
 * each 30 s at the door (the creator) before tapping in: one by default, one
 * with `?doorwarm=0` (the game as it was).  This checks:
 *   1. the door's warm ran by default (its head start about 25 s, groups
 *      ready at the tap) and not at all with `?doorwarm=0`;
 *   2. the loading screen's wait for the pictures (`loading` to `pictures`
 *      in __btLoadTimes()) is under half of the same run's `?doorwarm=0`;
 *   3. no address was asked for more often because of the warm: the
 *      requests by address up to the world, the warm on against off;
 *   4. the door answers: the page's longest hold at the door with the warm
 *      on is within MARGIN_MS of the warm off (run with
 *      BT_QA_CPU_THROTTLE=4 for the slow phone), and a tap on the creator's
 *      tab lands while the warm runs;
 *   5. the Test panel's words: "The door's head start: N s before the tap, K
 *      of T picture groups ready at the tap" (and "none (switched off)");
 *   6. the loading screen still waited for every group: `pictures` noted,
 *      the loading report has every group, both ways; nothing went wrong.
 *
 * DODGES (each turns a check red; planted by hand, see the PR):
 *   a non-idempotent group on the door's order (loginSpin: a raw fetch)  -> 3
 *   the warm running under ?doorwarm=0                                   -> 1
 *   the warm starting before the door's own art (no floor)               -> 1 (its doorAt to warmFrom)
 *   a group that rejects at the door poisoning the screen's await       -> 6
 *   the pacing still holding groups after the tap                       -> 2, 6
 *
 * Every number is the session's test machine's (its browser's own software
 * renderer under CHROMIUM_WEBGL_RENDERER=swiftshader), never a phone's.
 */
import * as H from './harness.mjs';
export const lane = 'full';
const PHONE = { width: 390, height: 844 };
const DOOR_S = 30;
const MARGIN_MS = Number(process.env.BT_DOORWARM_MARGIN_MS || 50);
const THROTTLE = Number(process.env.BT_QA_CPU_THROTTLE || 0);

/* the page's long tasks, from the start (a PerformanceObserver set before the bundle runs) */
const LONG = () => {
  window.__qaLong = [];
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__qaLong.push({ t: e.startTime, d: e.duration }); })
      .observe({ type: 'longtask', buffered: true });
  } catch (e) { /* no long-task timing: check 4 says so */ }
};

async function onePlayer(browser, { wsPort, webPort, rec }, off) {
  const tag = off ? 'off' : 'on';
  const P = await H.newPlayer(browser, { name: off ? 'DoorOff' : 'DoorOn', wsPort, webPort, world: 'wheel', viewport: PHONE, touch: true, init: LONG, query: off ? 'doorwarm=0' : '' });
  const reqs = new Map();
  const atDoor = new Set();   /* the addresses first asked while the door was up (before the tap) */
  let counting = true, door = true;
  P.ctx.on('request', (q) => {
    if (!counting) return;
    const m = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/[^#]*)/i.exec(q.url());
    if (!m || /^\/api\//.test(m[1])) return;   /* the worker's own (a player's id in it), not a file */
    const a = m[1].replace(/([?&])t=\d+/, '$1t=');   /* a time stamp is not an address of its own */
    if (door && !reqs.has(a)) atDoor.add(a);
    reqs.set(a, (reqs.get(a) || 0) + 1);
  });
  const stopAlive = H.keepAlive(P);
  let tabTap = null;
  try {
    await H.enterWorld(P, 180000, {
      beforePlay: async () => {
        /* the door: DOOR_S seconds in the creator, a tab tapped two thirds in */
        await P.page.waitForTimeout(Math.round(DOOR_S * 1000 * 2 / 3));
        tabTap = await P.page.evaluate(() => {
          const t = document.querySelector('.bt-cc-tabs [role="tab"][aria-selected="false"]');
          if (!t) return null;
          const r = t.getBoundingClientRect();
          return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), label: t.getAttribute('aria-label') || t.textContent };
        });
        if (tabTap) {
          const t0 = Date.now();
          await P.page.touchscreen.tap(tabTap.x, tabTap.y);
          const landed = await P.page.waitForFunction(({ x, y }) => {
            const el = document.elementFromPoint(x, y);
            const tab = el && el.closest('[role="tab"]');
            return !!tab && tab.getAttribute('aria-selected') === 'true';
          }, tabTap, { timeout: 5000, polling: 50 }).then(() => true, () => false);
          tabTap.landed = landed;
          tabTap.ms = Date.now() - t0;
        }
        await P.page.waitForTimeout(Math.round(DOOR_S * 1000 / 3));
        door = false;   /* the tap that plays comes next */
      },
    });
    const inWheel = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }), (v) => v.z === 'wheel' && !v.l,
      { timeout: 180000, label: 'in the Wheel (' + tag + ')' }).catch(() => null);
    rec.ok(`in the Wheel, the warm ${tag} (guard)`, !!inWheel);
    const lt = await H.waitFor(P, () => (window.__btLoadTimes ? window.__btLoadTimes() : null),
      (v) => !!v && v.steps.every((s) => s.at != null), { timeout: 90000, label: 'every step noted (' + tag + ')' }).catch(() => null)
      || await P.page.evaluate(() => (window.__btLoadTimes ? window.__btLoadTimes() : null));
    await P.page.waitForTimeout(3000);
    counting = false;
    const page = await P.page.evaluate(() => ({
      door: window.__btDoorWarm ? window.__btDoorWarm() : null,
      long: window.__qaLong || null,
      report: window.__btPreloadReport ? Object.keys(window.__btPreloadReport).map((k) => [k, window.__btPreloadReport[k]]) : null,
    }));
    const at = Object.create(null);
    for (const s of (lt && lt.steps) || []) at[s.key] = s.at;
    const d = page.door || {};
    /* the longest hold of the page at the door: long tasks from the door's
       first call to the tap (performance.now() seconds, as the door's) */
    const from = d.doorAt != null ? d.doorAt * 1000 : null, to = d.tapAt != null ? d.tapAt * 1000 : null;
    const longAtDoor = page.long && from != null && to != null ? page.long.filter((e) => e.t >= from && e.t <= to) : null;
    const hold = longAtDoor ? longAtDoor.reduce((m, e) => Math.max(m, e.d), 0) : null;
    const panel = await openPanelText(P);
    const out = { tag, lt, at, door: d, hold: hold == null ? null : Math.round(hold), longs: longAtDoor ? longAtDoor.length : null,
      reqs, atDoor, tabTap, report: page.report, panel, logs: P.logs.filter((l) => l.startsWith('pageerror')) };
    console.log(`    ${tag.toUpperCase()} slowest groups ${JSON.stringify(((lt && lt.groups) || []).slice(0, 14).map((g) => g.name + ' ' + g.s))}`);
    console.log(`    ${tag.toUpperCase()} loading ${at.loading} pictures ${at.pictures} world ${at.world} s; door ${JSON.stringify({ phase: d.phase, door: d.door, doorAt: d.doorAt, warmFrom: d.warmFrom, tapAt: d.tapAt, headStart: d.headStart, readyAtTap: d.readyAtTap, total: d.total, failed: d.failed })}; longest hold at the door ${out.hold} ms (${out.longs} long tasks); tab ${JSON.stringify(tabTap)}; ${reqs.size} addresses`);
    return out;
  } finally {
    stopAlive();
    await P.ctx.close().catch(() => {});
  }
}

/* the Test panel's Loading times text (mp-loadtimes' way: a held zone title) */
async function openPanelText(P) {
  const up = () => P.page.evaluate(() => !!Array.from(document.querySelectorAll('strong')).find((n) => n.textContent === 'Test panel'));
  for (let i = 0; i < 3 && !(await up()); i++) {
    const at = await P.page.evaluate(() => {
      const el = document.querySelector('.bt-zone-header__title');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    if (!at) { await P.page.waitForTimeout(1000); continue; }
    await P.page.mouse.move(at.x, at.y);
    await P.page.mouse.down();
    const t0 = Date.now();
    await P.page.waitForTimeout(1400);
    while (Date.now() - t0 < 8000 && !(await up())) await P.page.waitForTimeout(250);
    await P.page.mouse.up();
  }
  return P.page.evaluate(() => { const pre = document.querySelector('[data-dev-load-times]'); return pre ? pre.textContent : null; });
}

export async function run({ browser, wsPort, webPort, rec }) {
  console.log(`    the session's test machine, its browser's own renderer; BT_QA_CPU_THROTTLE=${THROTTLE || 'none'}; ${DOOR_S} s at the door`);
  const on = await onePlayer(browser, { wsPort, webPort, rec }, false);
  const off = await onePlayer(browser, { wsPort, webPort, rec }, true);
  /* ── 1 ── */
  rec.ok(`1. the warm ran by default (head start ${on.door.headStart} s, ${on.door.readyAtTap} of ${on.door.total} groups ready at the tap, floor ${on.door.doorAt}->${on.door.warmFrom} s) and not with ?doorwarm=0 (${off.door.phase})`,
    on.door.phase === 'tapped' && on.door.headStart >= DOOR_S - 8 && on.door.readyAtTap > 0 && on.door.warmFrom - on.door.doorAt >= 2.4
      && off.door.phase === 'off' && (off.door.started || []).length === 0, { on: on.door, off: off.door });
  /* ── 2 ── */
  const wait = (r) => (typeof r.at.pictures === 'number' && typeof r.at.loading === 'number' ? +(r.at.pictures - r.at.loading).toFixed(1) : null);
  const wOn = wait(on), wOff = wait(off);
  rec.ok(`2. loading to pictures ${wOn} s with the warm, under half of ${wOff} s with ?doorwarm=0`, wOn != null && wOff != null && wOn < wOff / 2, { wOn, wOff });
  /* ── 3 ── */
  /* the warm's own asks are the addresses first asked at the door with it on
     and not at the door without it: each asked no more often than without
     the warm, and none only with it (later asks -- a retry round, the
     shirt's facings -- are the game's own, the same both ways in sum) */
  const more = [], extra = [], warmAsks = [...on.atDoor].filter((u) => !off.atDoor.has(u));
  for (const u of warmAsks) { const n = on.reqs.get(u) || 0, m = off.reqs.get(u) || 0; if (n > m) (m ? more : extra).push(u + ' ' + n + '>' + m); }
  const fewer = [];
  for (const [u, m] of off.reqs) { const n = on.reqs.get(u) || 0; if (m > n) fewer.push(u + ' ' + n + '<' + m); }
  const sum = (r) => [...r.reqs.values()].reduce((a, b) => a + b, 0);
  const onlyOn = [...on.reqs.keys()].filter((u) => !off.reqs.has(u)), onlyOff = [...off.reqs.keys()].filter((u) => !on.reqs.has(u));
  console.log(`    ADDRESSES only with the warm (any time): ${onlyOn.length} ${JSON.stringify(onlyOn.slice(0, 12))}; only without: ${onlyOff.length} ${JSON.stringify(onlyOff.slice(0, 12))}`);
  console.log(`    REQUESTS on ${sum(on)} (${on.reqs.size} addresses), off ${sum(off)} (${off.reqs.size}); asked more often with the warm: ${more.length} ${JSON.stringify(more.slice(0, 12))}; only with the warm: ${extra.length} ${JSON.stringify(extra.slice(0, 12))}; fewer: ${fewer.length} ${JSON.stringify(fewer.slice(0, 8))}`);
  rec.ok(`3. no address asked twice because of the warm: ${warmAsks.length} addresses asked at the door by the warm, none asked more often (${more.length}) or only with it (${extra.length}); in all ${sum(on)} requests with it, ${sum(off)} without`,
    warmAsks.length > 0 && more.length === 0 && extra.length === 0, { more: more.slice(0, 20), extra: extra.slice(0, 20) });
  /* ── 4 ── */
  rec.ok(`4. the door answers: longest hold at the door ${on.hold} ms with the warm, ${off.hold} ms without (margin ${MARGIN_MS} ms, throttle ${THROTTLE || 'none'}); the creator's tab tap landed in ${on.tabTap && on.tabTap.ms} ms`,
    on.hold != null && off.hold != null && on.hold <= off.hold + MARGIN_MS && !!on.tabTap && on.tabTap.landed === true, { on: on.hold, off: off.hold, tab: on.tabTap });
  /* ── 5 ── */
  const lineOn = (on.panel || '').split('\n').find((l) => /^The door's head start: /.test(l));
  const lineOff = (off.panel || '').split('\n').find((l) => /^The door's head start: /.test(l));
  rec.ok(`5. the Test panel says the head start ("${lineOn}" | "${lineOff}")`,
    !!lineOn && /^The door's head start: \d+\.\d s before the tap, \d+ of \d+ picture groups ready at the tap$/.test(lineOn) && lineOff === "The door's head start: none (switched off)", { lineOn, lineOff });
  /* ── 6 ── */
  const full = (r) => Array.isArray(r.report) && r.report.length >= 40 && r.report.every(([, s]) => s === 'fulfilled' || s === 'rejected');
  const rej = (r) => (r.report || []).filter(([, s]) => s === 'rejected').map(([k]) => k).sort().join(',');
  rec.ok(`6. the loading screen waited for every group both ways (${on.report && on.report.length} and ${off.report && off.report.length}; rejected: on "${rej(on)}", off "${rej(off)}"), nothing went wrong on the page`,
    full(on) && full(off) && rej(on) === rej(off) && on.logs.length === 0 && off.logs.length === 0, { on: on.logs.slice(0, 3), off: off.logs.slice(0, 3) });
}

/* ═══ v2.3.6927: WHAT LINGERS OVER THE LEFT STICK AFTER USE (card OG part 39) ═══
 *
 * The owner, 23:03 UTC 2026-12-02: *"the left joystick makes a weird effect
 * after using it then pausing there's an overlay of some kind. Get rid of
 * that effect."*  Played with REAL touches (CDP Input.dispatchTouchEvent) in
 * the Wheel's BroTown, upright 390 x 844 and sideways 844 x 390, the stick
 * photographed (tools/qa/mp/out/stickov-*.png) at rest, walking (a half
 * push), sprinting (a full push: the rim sprints, v2.3.6647), and at 0.2,
 * 0.5, 1, 2 and 5 s after the thumb STOPS (held still at the centre) and
 * after it LIFTS.  Each moment lists what is drawn over the stick's corner
 * (an element at 5 % or more, its own opacity times its boxes').
 *
 * WHAT IT WAS (main 5b648998): the controller draws a resting stick always
 * (PadHousings), and the moving stick (its PRESSED picture, v2.3.6941) was
 * left over it at HALF strength for 2 s after every lift (JOY_FADE_MS), and
 * at .92 under a thumb held still: two sticks a few px apart, the arrows and
 * the rings doubled.  The sprint pool's ring (SprintArc, v2.3.7022) also
 * stays round the stick while the pool refills after a sprint: reported
 * here as data (kept: the owner, 23:12 UTC: "No it's double blur effect I want removed", the ring not the complaint).
 *
 *   s1. at rest: the moving stick hidden (the resting one is the stick);
 *   s2. a sprint, the thumb PAUSED (held still): the moving stick at full
 *       strength (the resting one never shows through); LIFTED: gone at once,
 *       at 0.2 s and every moment after (no 2-s half-strength ghost);
 *   s3. a walk alone, the same: gone 0.2 s after the lift;
 *   s4. `?stickclean=0`: yesterday's ghost back, the moving stick still shown
 *       at half strength 0.5 s after the lift (the off-ramp works);
 *   s5. no page errors.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const SCREENS = [
  ['upright', { width: 390, height: 844 }],
  ['sideways', { width: 844, height: 390 }],
];
const AFTER = [200, 500, 1000, 2000, 5000];

const DISC = (P) => P.page.evaluate(() => {
  const el = document.querySelector('.bt-joystick-base');
  const z = document.querySelector('[data-joyzone="L"]');
  if (!el || !z) return null;
  const b = el.getBoundingClientRect(), zb = z.getBoundingClientRect();
  return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, vw: innerWidth, vh: innerHeight, bandTop: zb.bottom, zoneLeft: zb.left };
});
/* what is drawn over the stick's corner: every element whose box meets a
   square of 1.6 x the well round its centre, at 5 % or more (its own opacity
   times every box's above it), the controller's own pieces named */
const OVER = (P, D) => P.page.evaluate((D) => {
  const half = D.w * 0.8;
  const L = D.x - half, R = D.x + half, T = D.y - half, B = D.y + half;
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('canvas')) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 4 || b.height < 4 || b.right < L || b.left > R || b.bottom < T || b.top > B) continue;
    if (b.width > D.vw * 0.9 && b.height > D.vh * 0.5) continue;   /* the zones and the page */
    let o = 1, n = el, vis = true;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') { vis = false; break; }
      o *= +cs.opacity;
      n = n.parentElement;
    }
    if (!vis || o < 0.05) continue;
    const cls = String((el.className && el.className.baseVal != null ? el.className.baseVal : el.className) || '');
    const tag = el.tagName.toLowerCase();
    if (['path', 'circle', 'line', 'g', 'rect', 'polygon', 'defs', 'stop', 'lineargradient', 'radialgradient', 'use'].includes(tag)) continue;
    out.push({ tag, cls: cls.slice(0, 40), data: [...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => a.name + '=' + a.value).join(' ').slice(0, 80), o: +o.toFixed(2), box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] });
  }
  const arc = document.querySelector('[data-sprint-pool]');
  return { arc: arc ? { pool: arc.getAttribute('data-sprint-pool'), frac: arc.getAttribute('data-pool-frac'), o: +getComputedStyle(arc).opacity, mounted: true } : { mounted: false }, out };
}, D);
/* the moving stick: its box's opacity and its base's (the ghost is the box shown with no thumb, the base under 1) */
const MOVING = (P) => P.page.evaluate(() => {
  const z = document.querySelector('.bt-joystick-zone'), b = document.querySelector('.bt-joystick-base');
  return { box: z ? +getComputedStyle(z).opacity : null, base: b ? +getComputedStyle(b).opacity : null };
});
const SPRINT = (P) => H.readState(P, (S) => ({ on: !!(S._sprint && S._sprint.on), how: S._sprint && S._sprint.how, sx: S.stickX || 0, sy: S.stickY || 0 }));
async function frames(P, n) {
  const f0 = await H.readState(P, (S) => S._frameCount || 0);
  await H.waitFor(P, (S) => S._frameCount || 0, (v) => v >= f0 + n, { timeout: 90000, label: n + ' frames' }).catch(() => null);
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const errs = [];
  const players = [];
  const runs = [...SCREENS.map(([l, v]) => [l, v, '']), ['upright stickclean=0', SCREENS[0][1], 'stickclean=0']];
  /* STK_ONLY=sideways (a label's start): that one alone, by hand */
  const only = process.env.STK_ONLY || '';
  const todo = only ? runs.filter(([l]) => l.startsWith(only)) : runs;
  try {
    for (const [label, viewport, query] of todo) {
      const P = await H.newPlayer(browser, { name: 'Stk' + players.length, wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel', query: query || undefined });
      players.push(P);
      P.page.on('pageerror', (e) => errs.push(label + ': ' + String((e && e.message) || e).slice(0, 200)));
      /* this box can take over 2 minutes to load sideways, untouched: the page's idle logout (IDLE_LOGOUT_MS)
         would log the bro out before a thumb lands ("You were away"), so the test counts as input */
      await P.page.evaluate(() => { setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 5000); }).catch(() => null);
      await H.enterWorld(P);
      const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
        { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
      rec.ok(`${label}: in the Wheel's BroTown (guard)`, !!inW, inW);
      if (!inW) continue;
      await P.page.waitForTimeout(2500);
      const cdp = await P.ctx.newCDPSession(P.page);
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      const me = await H.readState(P, (S) => S.myId);
      await H.devOp(wsPort, 'vitals', me, { heal: true });
      const D = await DISC(P);
      rec.ok(`${label}: the stick is drawn (guard)`, !!D && D.w > 30, D);
      if (!D) continue;
      const half = Math.round(D.w * 1.1);
      const clip = { x: Math.max(0, D.x - half), y: Math.max(0, D.y - half), width: half * 2, height: half * 2 };
      const tag = label.replace(/[^a-z0-9]+/gi, '-');
      const shot = (name) => P.page.screenshot({ path: join(OUT, `stickov-${tag}-${name}.png`), clip }).catch(() => null);
      const log = {};
      const look = async (name) => { await shot(name); const o = await OVER(P, D); o.mv = await MOVING(P); log[name] = o; return o; };
      const ghost = (o) => o.mv.box > 0.05 && o.mv.base < 0.99;   /* the moving stick shown, the resting one through it */

      const rest = await look('0-rest');
      rec.ok(`s1. ${label}: at rest the moving stick is hidden (box ${rest.mv.box})`, rest.mv.box < 0.05, rest.mv);

      /* a full push west, held: the rim sprints (v2.3.6647) */
      const x0 = Math.round(D.x), y0 = Math.round(D.y);
      const reach = Math.max(18, Math.min(D.w / 2, x0 - 18));
      await touch('touchStart', [{ x: x0, y: y0, id: 7 }]);
      await P.page.waitForTimeout(60);
      for (let d = 3; d <= reach * 0.5; d += 3) { await touch('touchMove', [{ x: x0 - d, y: y0, id: 7 }]); await P.page.waitForTimeout(25); }
      await frames(P, 3);
      await look('1-walking');
      for (let d = reach * 0.5; d <= reach + 2; d += 3) { await touch('touchMove', [{ x: x0 - d, y: y0, id: 7 }]); await P.page.waitForTimeout(25); }
      await touch('touchMove', [{ x: x0 + 2, y: y0, id: 7 }]).catch(() => null);
      await touch('touchMove', [{ x: x0 - reach - 2, y: y0, id: 7 }]);
      await P.page.waitForTimeout(1500);
      const sp = await SPRINT(P);
      rec.ok(`${label}: a full push sprints (guard; ${JSON.stringify(sp)})`, sp.on, sp);
      await look('2-sprinting');
      /* the thumb PAUSES: back to the middle and held there */
      await touch('touchMove', [{ x: x0, y: y0, id: 7 }]);
      let t0 = Date.now();
      const paused = [];
      for (const ms of AFTER) { const w = ms - (Date.now() - t0); if (w > 0) await P.page.waitForTimeout(w); paused.push([ms, await look('3-paused-' + ms)]); }
      await touch('touchEnd', [{ x: x0, y: y0, id: 7 }]);
      t0 = Date.now();
      const lifted = [];
      for (const ms of AFTER) { const w = ms - (Date.now() - t0); if (w > 0) await P.page.waitForTimeout(w); lifted.push([ms, await look('4-lifted-' + ms)]); }
      const ringAt = (L) => L.filter(([, o]) => o.arc.mounted && o.arc.o > 0.05).map(([ms, o]) => ms + 'ms:' + o.arc.pool + '@' + o.arc.frac);
      const mvAt = (L) => L.map(([ms, o]) => ms + 'ms box ' + o.mv.box + ' base ' + o.mv.base).join('; ');
      rec.ok(`${label}: the sprint pool's ring after the sprint (data, kept: paused ${ringAt(paused).join(', ') || 'never'}; lifted ${ringAt(lifted).join(', ') || 'never'})`, true);
      if (query === 'stickclean=0') {
        const g = lifted.find(([ms]) => ms === 500);
        rec.ok(`s4. ${label}: yesterday's ghost is back 0.5 s after the lift (${mvAt(lifted)})`, !!g && ghost(g[1]), mvAt(lifted));
      } else {
        rec.ok(`s2. ${label}: a sprint, the thumb PAUSED: the moving stick at full strength (${mvAt(paused)})`, paused.every(([, o]) => o.mv.box > 0.95 && o.mv.base > 0.99), mvAt(paused));
        rec.ok(`s2. ${label}: LIFTED: gone at once, no ghost at any moment (${mvAt(lifted)})`, lifted.every(([, o]) => o.mv.box < 0.05), mvAt(lifted));

        /* s3: a walk alone (a half push), paused, lifted */
        await P.page.waitForTimeout(8000);
        await touch('touchStart', [{ x: x0, y: y0, id: 8 }]);
        for (let d = 3; d <= reach * 0.5; d += 3) { await touch('touchMove', [{ x: x0, y: y0 - d, id: 8 }]); await P.page.waitForTimeout(25); }
        await P.page.waitForTimeout(1200);
        await touch('touchMove', [{ x: x0, y: y0, id: 8 }]);
        await P.page.waitForTimeout(1000);
        const wp = await look('5-walk-paused');
        await touch('touchEnd', [{ x: x0, y: y0, id: 8 }]);
        await P.page.waitForTimeout(200);
        const wl = await look('6-walk-lifted');
        rec.ok(`s3. ${label}: a walk alone: paused full strength (box ${wp.mv.box}, base ${wp.mv.base}), 0.2 s after the lift gone (box ${wl.mv.box})`, wp.mv.base > 0.99 && wl.mv.box < 0.05, { wp: wp.mv, wl: wl.mv });
      }
      rec.ok(`${label}: the moments (data)`, true, Object.fromEntries(Object.entries(log).map(([k, o]) => [k, { arc: o.arc.pool, mv: o.mv }])));
      await P.ctx.close().catch(() => {});
    }
    rec.ok('s5. no page errors', errs.length === 0, errs.slice(0, 5));
  } finally {
    for (const P of players) await P.ctx.close().catch(() => {});
  }
}

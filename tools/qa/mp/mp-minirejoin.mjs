/* ═══ v2.3.7101: THE MINIMAP AFTER A REJOIN (card OG part 39, job 2a) ═══
 *
 * The owner, 23:03 UTC 2026-12-02: *"after rejoining the game the minimap is
 * in expanded mode for some reason."*  Every way a phone rejoins, played on
 * a touch page in the Wheel's BroTown, upright 390 x 844 and sideways
 * 844 x 390 (real CDP touches), and after each: is the world map open
 * (`[data-world-map]`), and is the minimap its phone size (132 px, k 1)?
 *
 *   m1. the page put in the background and brought back (visibilitychange);
 *   m2. the socket dropped and reconnected by itself;
 *   m3. away too long ("You were away, so your character logged out."), then
 *       a tap on "I'm back";
 *   m3b. ...and a tap on the MINIMAP as the way back (the page takes any
 *       touch as "I'm back"): on main 0358f5b the same touch went on to the
 *       minimap's button and the full-screen map opened as the world came
 *       back (v2.3.7101: the minimap takes a press only 0.8 s after the
 *       world is up, game/mapFrame.js miniPressOk);
 *   (a death is not played here: it needs a walk to a fight; the respawn is a
 *    move inside the Wheel, the page's world map untouched by it, as read)
 *   m5. the phone turned (upright to sideways and back);
 *   m6. a reload (MR_RELOAD=1);
 *   m7. a tap ON the minimap still opens the map (the button works);
 *   m8. no page errors.
 * Pictures: tools/qa/mp/out/minirejoin-*.png.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const SCREENS = [
  ['upright', { width: 390, height: 844 }],
  ['sideways', { width: 844, height: 390 }],
];

const LOOK = (P) => P.page.evaluate(() => {
  const r = window.__btWheelMini || null;
  const m = document.querySelector('[data-world-map]');
  const b = document.getElementById('bt-resume-banner');
  const bb = b && b.querySelector('button');
  const box = (el) => { if (!el) return null; const q = el.getBoundingClientRect(); return { l: Math.round(q.left), t: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height) }; };
  const S = window._gameState && window._gameState.current;
  return { mapOpen: !!m, mapBox: box(m), mini: r ? { left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.w), h: Math.round(r.h), k: r.k || 1 } : null,
    openBtn: box(document.querySelector('[data-world-map-open]')), banner: box(b), bannerBtn: box(bb),
    zone: S && S.currentZone, conn: S && S._realtimeStatus, vw: innerWidth, vh: innerHeight };
});
async function waitIn(P) {
  return H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, mini: !!window.__btWheelMini }), (v) => v.zone === 'wheel' && !v.loading && v.mini,
    { timeout: 150000, label: 'in the Wheel, the minimap drawn' }).catch(() => null);
}
const keepAlive = (P) => P.page.evaluate(() => {
  /* this box can take minutes to load: the page's idle logout would put the bro out before a test's tap */
  clearInterval(window.__qaAlive);
  window.__qaAlive = setInterval(() => { const S = window._gameState && window._gameState.current; if (S && !window.__qaLetIdle) S._lastInputAt = Date.now(); }, 5000);
}).catch(() => null);

/* every socket the page opens, kept (mp-comeback's way: a browser API, as harness.mjs allows) */
function SOCKETS() {
  window.__qaSockets = [];
  const W = window.WebSocket;
  window.WebSocket = function (u, p) { const ws = p === undefined ? new W(u) : new W(u, p); window.__qaSockets.push(ws); return ws; };
  window.WebSocket.prototype = W.prototype;
  for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) window.WebSocket[k] = W[k];
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const errs = [];
  const only = process.env.MR_ONLY || '';
  for (const [label, viewport] of SCREENS.filter(([l]) => !only || l === only)) {
    const P = await H.newPlayer(browser, { name: 'Mr' + label.slice(0, 3), wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel',
      query: process.env.MR_Q || 'menus3=1',   /* the owner's menus (the harness's default is menus3=0) */
      init: `(${SOCKETS.toString()})()` });
    try {
      P.page.on('pageerror', (e) => errs.push(label + ': ' + String((e && e.message) || e).slice(0, 200)));
      await keepAlive(P);
      await H.enterWorld(P);
      const inW = await waitIn(P);
      rec.ok(`${label}: in the Wheel's BroTown, the minimap drawn (guard)`, !!inW, inW);
      if (!inW) continue;
      await P.page.waitForTimeout(2000);
      const cdp = await P.ctx.newCDPSession(P.page);
      const tap = async (x, y) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 3 }] });
        await P.page.waitForTimeout(60);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const shot = (n) => P.page.screenshot({ path: join(OUT, `minirejoin-${label}-${n}.png`) }).catch(() => null);
      const closeMap = () => P.page.evaluate(() => { if (window.__btWorldMapOpen) window.__btWorldMapOpen(false); }).catch(() => null);
      const base = await LOOK(P);
      rec.ok(`${label}: before: the map shut, the minimap a phone's (${JSON.stringify(base.mini)})`, !base.mapOpen && !!base.mini && base.mini.k === 1 && base.mini.w <= 140, base);
      await shot('0-before');
      const say = (tag, what, L) => rec.ok(`${tag}. ${label}, ${what}: the map ${L.mapOpen ? 'OPEN' : 'shut'}, the minimap ${L.mini ? L.mini.w + ' px k ' + L.mini.k : 'none'}`, !L.mapOpen && !!L.mini && L.mini.k === 1 && L.mini.w <= 140, L);

      /* m1: the background and back */
      await P.page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide'));
      });
      await P.page.waitForTimeout(3000);
      await P.page.evaluate(() => {
        delete document.hidden; delete document.visibilityState;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pageshow'));
        window.dispatchEvent(new Event('focus'));
      });
      await P.page.waitForTimeout(4000);
      const L1 = await LOOK(P); await shot('1-background'); say('m1', 'back from the background', L1); await closeMap();

      /* m2: the socket dropped */
      const dropped = await P.page.evaluate(() => {
        const live = (window.__qaSockets || []).filter((w) => w.readyState === 1);
        const ws = live[live.length - 1];
        if (ws) ws.close();
        return !!ws;
      });
      await P.page.waitForTimeout(1500);
      await H.waitFor(P, (S) => S._realtimeStatus, (v) => v === 'connected', { timeout: 60000, label: 'reconnected' }).catch(() => null);
      await P.page.waitForTimeout(3000);
      const L2 = await LOOK(P); await shot('2-socket'); say('m2', `the socket dropped (${dropped}) and back`, L2); await closeMap();

      /* m3: away, then "I'm back" tapped */
      await P.page.evaluate(() => { window.__qaLetIdle = true; const S = window._gameState.current; S.channel.idleLogout(); });
      const ban = await H.waitFor(P, () => { const b = document.querySelector('#bt-resume-banner button'); if (!b) return null; const q = b.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }, (v) => !!v, { timeout: 10000, label: 'the banner' }).catch(() => null);
      const L3a = await LOOK(P); await shot('3a-away');
      const over = ban && L3a.openBtn && ban.x >= L3a.openBtn.l && ban.x <= L3a.openBtn.l + L3a.openBtn.w && ban.y >= L3a.openBtn.t && ban.y <= L3a.openBtn.t + L3a.openBtn.h;
      rec.ok(`${label}: the banner's "I'm back" at ${ban ? Math.round(ban.x) + ',' + Math.round(ban.y) : '-'} ${over ? 'IS over' : 'is not over'} the minimap's open button (data)`, true, { ban, openBtn: L3a.openBtn, banner: L3a.banner });
      await P.page.evaluate(() => { window.__qaLetIdle = false; });
      if (ban) await tap(Math.round(ban.x), Math.round(ban.y));
      await H.waitFor(P, (S) => S._realtimeStatus, (v) => v === 'connected', { timeout: 60000, label: 'back' }).catch(() => null);
      await P.page.waitForTimeout(3000);
      const L3 = await LOOK(P); await shot('3-imback'); say('m3', '"I\'m back" tapped', L3); await closeMap();

      /* m3b: away, then a tap on the minimap's middle as the way back */
      await P.page.evaluate(() => { window.__qaLetIdle = true; window._gameState.current.channel.idleLogout(); });
      await H.waitFor(P, () => !!document.getElementById('bt-resume-banner'), (v) => v, { timeout: 10000, label: 'the banner again' }).catch(() => null);
      await P.page.evaluate(() => { window.__qaLetIdle = false; });
      const ob = L3a.openBtn || base.openBtn;
      if (ob) await tap(Math.round(ob.l + ob.w / 2), Math.round(ob.t + ob.h / 2));
      await H.waitFor(P, (S) => S._realtimeStatus, (v) => v === 'connected', { timeout: 60000, label: 'back' }).catch(() => null);
      await P.page.waitForTimeout(3000);
      const L3b = await LOOK(P); await shot('3b-tapback'); say('m3b', 'a tap on the minimap as the way back', L3b); await closeMap();

      /* m5: turned and back */
      await P.page.setViewportSize({ width: viewport.height, height: viewport.width });
      await P.page.waitForTimeout(4000);
      const L5a = await LOOK(P); await shot('5a-turned'); say('m5', 'turned', L5a); await closeMap();
      await P.page.setViewportSize(viewport);
      await P.page.waitForTimeout(4000);
      const L5 = await LOOK(P); await shot('5-turnedback'); say('m5', 'turned back', L5); await closeMap();

      /* m6: a reload (MR_RELOAD=1: on this box a reload under the new menus can hang at the door for minutes) */
      if (process.env.MR_RELOAD) {
      await P.page.reload().catch(() => null);
        await keepAlive(P);
        await H.enterWorld(P).catch(() => null);
        await waitIn(P);
        await keepAlive(P);
        await P.page.waitForTimeout(3000);
        const L6 = await LOOK(P); await shot('6-reload'); say('m6', 'after a reload', L6); await closeMap();
      }
      /* m7: a tap on the minimap opens the map */
      const L7a = await LOOK(P);
      if (L7a.openBtn) await tap(Math.round(L7a.openBtn.l + L7a.openBtn.w / 2), Math.round(L7a.openBtn.t + L7a.openBtn.h / 2));
      await P.page.waitForTimeout(2500);
      const L7 = await LOOK(P); await shot('7-tapmini');
      rec.ok(`m7. ${label}: a tap on the minimap opens the world map`, L7.mapOpen, L7);
      await closeMap();
    } finally {
      await P.ctx.close().catch(() => {});
    }
  }
  rec.ok('m8. no page errors', errs.length === 0, errs.slice(0, 5));
}

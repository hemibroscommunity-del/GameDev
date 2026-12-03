/* ═══ v2.3.7100: THE QUEST'S LINES ON THE MINIMAP AND THE WORLD MAP, AND THE MAP'S FRAME (card OG part 39, job 2b/2c) ═══
 *
 * The owner, 23:03 UTC 2026-12-02: *"Reduce the size of the expanded minimap
 * frame so it's less disorienting. Also see if you can improve the quest
 * indicator lines on the minimap (they often appear stretched or unnatural on
 * the minimap canvas"*.  On a touch phone in the Wheel's BroTown, upright
 * 390 x 844 (and sideways 844 x 390 with QL_SIDE=1), the quest's star NEAR
 * (where you arrive: Mayor Bro's) and FAR (the bro hopped ~2,400 px away, the
 * star off the minimap), photographed: the minimap, and the world map as it
 * opens (tools/qa/mp/out/questlines-*.png).
 *
 *   q1. the world map is a FRAME on a phone: inside the play area, about four
 *       fifths of the shorter side, the game seen round it (`?mapframe=0`:
 *       the whole screen, as before);
 *   q2. a tap outside the frame closes it; its ✕ closes it;
 *   q3. the quest's line on the world map: drawn in the map's own pixels (its
 *       canvas's drawing size its CSS size x the device's, so nothing is
 *       stretched), ending at the star or at the frame's edge toward it;
 *   q4. no page errors.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const MAPQ = (P) => P.page.evaluate(() => {
  const m = document.querySelector('[data-world-map]');
  const cv = document.querySelector('[data-world-map-canvas]');
  const box = (el) => { if (!el) return null; const q = el.getBoundingClientRect(); return { l: Math.round(q.left), t: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height) }; };
  const S = window._gameState && window._gameState.current;
  return { open: !!m, frame: m ? m.getAttribute('data-map-frame') : null, box: box(m), cv: box(cv),
    cvPx: cv ? { w: cv.width, h: cv.height } : null, dpr: devicePixelRatio, vw: innerWidth, vh: innerHeight,
    band: (() => { const z = document.querySelector('[data-joyzone="L"]'); return z ? Math.round(z.getBoundingClientRect().bottom) : null; })(),
    road: window.__btMinimap ? window.__btMinimap.road || null : null, mini: window.__btWheelMini || null,
    me: S && S.player ? { x: Math.round(S.player.x), y: Math.round(S.player.y) } : null };
});

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const errs = [];
  const screens = [['upright', { width: 390, height: 844 }]];
  if (process.env.QL_SIDE) screens.push(['sideways', { width: 844, height: 390 }]);
  const looks = (process.env.QL_LOOKS || 'frame,whole').split(',');
  for (const [label, viewport] of screens) {
    for (const look of looks) {
      const tag = label + '-' + look;
      const P = await H.newPlayer(browser, { name: 'Ql' + label.slice(0, 2) + look.slice(0, 2), wsPort, webPort, viewport, touch: true, dpr: 2, world: 'wheel',
        query: look === 'whole' ? 'mapframe=0&menus3=1' : 'menus3=1' });
      try {
        P.page.on('pageerror', (e) => errs.push(tag + ': ' + String((e && e.message) || e).slice(0, 200)));
        await P.page.evaluate(() => { setInterval(() => { const S = window._gameState && window._gameState.current; if (S) S._lastInputAt = Date.now(); }, 5000); }).catch(() => null);
        await H.enterWorld(P);
        const inW = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, mini: !!window.__btWheelMini }), (v) => v.zone === 'wheel' && !v.loading && v.mini,
          { timeout: 150000, label: 'in the Wheel' }).catch(() => null);
        rec.ok(`${tag}: in the Wheel's BroTown (guard)`, !!inW, inW);
        if (!inW) continue;
        await P.page.waitForTimeout(2500);
        const cdp = await P.ctx.newCDPSession(P.page);
        const tap = async (x, y) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 4 }] });
          await P.page.waitForTimeout(60);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        };
        const miniShot = async (n) => {
          const m = await P.page.evaluate(() => window.__btWheelMini || null);
          if (m) await P.page.screenshot({ path: join(OUT, `questlines-${tag}-${n}-mini.png`), clip: { x: Math.max(0, m.left - 6), y: Math.max(0, m.top - 6), width: m.w + 12, height: m.h + 40 } }).catch(() => null);
        };
        const openMap = async () => {
          const m = await P.page.evaluate(() => window.__btWheelMini || null);
          if (m) await tap(Math.round(m.left + m.w / 2), Math.round(m.top + m.h / 2));
          await H.waitFor(P, () => !!document.querySelector('[data-world-map]'), (v) => v, { timeout: 15000, label: 'the map open' }).catch(() => null);
          await P.page.waitForTimeout(2500);
        };
        for (const where of ['near', 'far']) {
          if (where === 'far') {
            const me = await H.readState(P, (S) => ({ x: S.player.x, y: S.player.y }));
            await H.hopTo(P, me.x + 2400, me.y + 300, { tries: 60 }).catch(() => null);
            await P.page.waitForTimeout(2500);
          }
          await miniShot(where);
          await openMap();
          const Q = await MAPQ(P);
          await P.page.screenshot({ path: join(OUT, `questlines-${tag}-${where}-map.png`) }).catch(() => null);
          rec.ok(`${tag}, ${where}: the map (data)`, true, Q);
          if (look === 'frame') {
            const short = Math.min(Q.vw, (Q.band || Q.vh) - 44);
            rec.ok(`q1. ${tag}, ${where}: a frame inside the play area (${Q.box && Q.box.w} x ${Q.box && Q.box.h}; the area's shorter side ${short})`,
              Q.open && !!Q.frame && !!Q.box && Q.box.w < Q.vw && Q.box.h <= short && Q.box.h >= short * 0.6 && Q.box.t >= 40 && Q.box.t + Q.box.h <= (Q.band || Q.vh), Q);
          } else {
            rec.ok(`q1. ${tag}, ${where}: ?mapframe=0, the whole screen`, Q.open && !Q.frame && !!Q.box && Q.box.w === Q.vw && Q.box.h === Q.vh, Q);
          }
          rec.ok(`q3. ${tag}, ${where}: the map's canvas drawn at its own size (${Q.cvPx && Q.cvPx.w} x ${Q.cvPx && Q.cvPx.h} for ${Q.cv && Q.cv.w} x ${Q.cv && Q.cv.h} CSS at ${Q.dpr})`,
            !!Q.cv && !!Q.cvPx && Math.abs(Q.cvPx.w - Q.cv.w * Q.dpr) <= 2 && Math.abs(Q.cvPx.h - Q.cv.h * Q.dpr) <= 2, Q);
          /* close: outside the frame (or the ✕ when it is the whole screen) */
          if (Q.frame && Q.box) await tap(Math.round(Q.vw / 2), Math.max(Q.box.t + Q.box.h + 8, Math.round(Q.box.t + Q.box.h + ((Q.band || Q.vh) - Q.box.t - Q.box.h) / 2)));
          else await P.page.evaluate(() => { const b = document.querySelector('[data-world-map-close]'); if (b) b.click(); });
          await P.page.waitForTimeout(1500);
          const shut = await P.page.evaluate(() => !document.querySelector('[data-world-map]'));
          rec.ok(`q2. ${tag}, ${where}: ${Q.frame ? 'a tap outside the frame' : 'its ✕'} closes it`, shut);
          if (!shut) await P.page.evaluate(() => window.__btWorldMapOpen && window.__btWorldMapOpen(false));
        }
      } finally {
        await P.ctx.close().catch(() => {});
      }
    }
  }
  rec.ok('q4. no page errors', errs.length === 0, errs.slice(0, 5));
}

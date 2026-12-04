/* ═══ v2.3.7110: A PAGE FROZEN BETWEEN PLAY AND ITS JOIN STILL GETS IN (card OG) ═══
 *
 * A new player taps Play and the page freezes before its join: a phone
 * locked right after Play, or the first page of a slow box (three minutes of
 * program setup on this one, qa-facing).  The AFK logout (BroTown's 2 s slot,
 * IDLE_LOGOUT_MS, 2 minutes since the last input) used to hang that page up
 * the moment it thawed -- its last input the Play tap -- before it ever
 * joined; the "You were away" banner lay under the loading veil, which said
 * "Still connecting... we keep trying" while nothing tried.  Now the logout
 * waits for a page the server let in, and the page's first entry restarts
 * the AFK clock (wsClient.js idleLogout, its state_sync).
 *
 * The scenario: the door, Play, and the page's thread held FREEZE_MS (past
 * IDLE_LOGOUT_MS) from the moment its line is made, before the line's open
 * and its join.  No input after the tap (a
 * keep-alive's key would restart the clock and hide the bug).  Then: the
 * player is in the world (the worker's state_sync came, the server ready,
 * the Wheel), still in it a few AFK slots later, and no "You were away"
 * banner.  The plant (the fix removed): the page sits logged out under the
 * veil (docs/plan/census or the PR's words).  One phone, upright.
 */
import * as H from './harness.mjs';
export const lane = 'full';

const FREEZE_MS = 125000;   /* past IDLE_LOGOUT_MS (120 s, BroTown.jsx) */

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Frozebro', wsPort, webPort, world: 'wheel', viewport: { width: 390, height: 844 }, touch: true });
  try {
    /* the freeze is armed at the door: the game's line, made after the Play
       tap, starts it on the page's thread, so the line's open and the join
       wait for the thaw (as the box's first page did: socket made, a long
       block, then the open and the join) */
    const beforePlay = () => P.page.evaluate((ms) => {
      window.__btFroze = null;
      const W = window.WebSocket;
      let armed = true;
      const Wrapped = function (url, p) {
        const s = p ? new W(url, p) : new W(url);
        if (armed && /\/ws\?/.test(String(url))) {
          armed = false;
          setTimeout(() => { const t = Date.now(); while (Date.now() - t < ms) { /* frozen */ } window.__btFroze = { ms: Date.now() - t, at: t }; }, 0);
        }
        return s;
      };
      Wrapped.prototype = W.prototype;
      Object.assign(Wrapped, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
      window.WebSocket = Wrapped;
    }, FREEZE_MS);
    const t0 = Date.now();
    await H.enterWorld(P, 600000, { beforePlay });
    const froze = await P.page.evaluate(() => window.__btFroze).catch(() => null);
    rec.ok('the page was frozen past the AFK limit after Play (guard)', !!froze && froze.ms >= FREEZE_MS, froze);
    /* in the world: the worker's state_sync, the server ready, the Wheel */
    const inn = await H.waitFor(P, (S) => ({ caps: !!S._serverCaps, status: S._realtimeStatus, zone: S.currentZone, hold: !!S._netHold,
      banner: !!document.getElementById('bt-resume-banner') }),
    (v) => v.caps && v.zone === 'wheel' && !v.hold, { timeout: 240000, label: 'in the world after the freeze' }).catch((e) => ({ err: String(e).slice(0, 300) }));
    rec.ok('after the freeze: in the world (the join came; the server let it in)', !!inn && inn.caps && inn.zone === 'wheel', { inn, s: Math.round((Date.now() - t0) / 1000) });
    /* three AFK slots on (2 s each) with no input: still in, never logged out */
    await P.page.waitForTimeout(8000);
    const after = await H.readState(P, (S) => ({ status: S._realtimeStatus, caps: !!S._serverCaps, hold: !!S._netHold,
      banner: (document.getElementById('bt-resume-banner') || {}).innerText || null }));
    rec.ok('still in the world a few AFK slots later: not logged out, no "You were away" banner', !!after && after.status !== 'idle' && !after.banner && !after.hold, after);
    const log = await P.page.evaluate(() => { try { return JSON.parse(localStorage.getItem('bt-crashlog') || '[]').map((e) => e.kind + ': ' + String(e.msg).slice(0, 80)); } catch (e) { return []; } });
    console.log('    crash log: ' + JSON.stringify(log));
  } finally {
    await P.ctx.close().catch(() => {});
  }
}

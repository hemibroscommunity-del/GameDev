/* ═══ A BLOCK COSTS STAMINA BY THE HIT, ON A REAL PAGE (v2.3.6987, card PTS part 9) ═══
 *
 * The owner, 2026-12-02: "One bar" -- the stamina (Energy) bar is the
 * shield's hp, and a blocked hit drains it by how hard it hits
 * (server/src/blockhit.js; docs/specs/six-points.md (i)).  The worker's
 * prices are pinned in node (server/test/block-by-hit.test); this plays them
 * through a real worker and a real page:
 *
 * A computer (wide), in the world, the Pine Shield on the arm (the dev kit:
 * the tutorial's own mint), untouchable (god mode, so a blow that slips past
 * the guard costs nothing here), at the Flame Fields' inner end next to its
 * monsters, the guard up toward them (Q):
 *   1. the worker says caps.blockByHit (the page's card and Points window
 *      follow it);
 *   2. a level-1 character: blocked swings cost an ordinary hit's price, more
 *      than the floor (the popup under "Blocked!" is the worker's
 *      `staminaDrain`, gameEvents.js);
 *   3. the same monsters on a level-40 character: every blocked swing costs
 *      the floor (2) -- a weak hit clearly less;
 *   4. no page errors.
 *
 *   node tools/qa/mp/run.mjs blockhit
 */
import * as H from './harness.mjs';
export const lane = 'full';

const WIDE = { width: 1280, height: 800 };
const HOLD_MS = 22000;   /* a phase: a swing every 1.5 s at best, a slow box draws a few frames a second */

/* the nearest live monster drawn, and the player */
const nearest = (P) => P.page.evaluate(() => {
  const S = window._gameState.current, p = S.player;
  const m = (S.monsters || []).filter((x) => x && x.alive !== false && (x.curHp == null || x.curHp > 0))
    .map((x) => ({ x: x.x, y: x.y, d: Math.hypot(x.x - p.x, x.y - p.y) })).sort((a, b) => a.d - b.d)[0];
  return { m: m || null, px: p.x, py: p.y, up: !!S._shieldUp };
});

/* one phase: stay within a swing of the nearest monster, the guard up, and
   collect the "-N⚡" popups the worker's blocked hits put up */
async function phase(P, ms) {
  await P.page.evaluate(() => { window.__bhSeen = []; });
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await nearest(P).catch(() => null);
    if (s && s.m && s.m.d > 60 && s.m.d < 900) {
      /* to 45 px short of it, along the line from it to us */
      await H.glideTo(P, s.m.x + (s.px - s.m.x) * 45 / s.m.d, s.m.y + (s.py - s.m.y) * 45 / s.m.d, { timeoutMs: 6000 }).catch(() => {});
    }
    const now = await nearest(P).catch(() => null);
    if (now && !now.up) { await P.page.keyboard.press('q'); }
    await P.page.waitForTimeout(800);
  }
  return P.page.evaluate(() => (window.__bhSeen || []).slice());
}

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Blockhit', wsPort, webPort, viewport: WIDE, world: 'wheel', wide: true });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String((e && e.message) || e).slice(0, 200)));
  try {
    await H.enterWorld(P);
    const inW = await H.waitFor(P, (S) => ({ z: S.currentZone, l: !!S._zoneLoading }),
      (v) => v.z === 'wheel' && !v.l, { timeout: 150000, label: 'into the world' }).catch(() => null);
    const why = inW ? null : await P.page.evaluate(() => { const S = window._gameState && window._gameState.current; return S ? { z: S.currentZone, l: !!S._zoneLoading, ws: S._ws && S._ws.readyState, txt: document.body.innerText.slice(0, 200) } : { noState: true, txt: document.body.innerText.slice(0, 200) }; }).catch((e) => String(e));
    rec.ok('a computer in the world (guard)', !!inW, inW || why);
    if (!inW) return;
    await H.closeNpcDialogue(P).catch(() => {});
    const me = await H.readState(P, (S) => S.myId);
    /* past the Mayor's gate (mp-membudget's way), the Pine Shield on the arm, untouchable */
    await H.devOp(wsPort, 'quests', me).catch(() => null);
    const kit = await H.devOp(wsPort, 'kit', me, { what: 'shield' }).catch(() => null);
    await H.devOp(wsPort, 'vitals', me, { heal: true, god: true, godMinutes: 30 }).catch(() => null);
    await P.page.evaluate(() => {
      const S = window._gameState.current, R = S.rpg;
      if (!R._quests || typeof R._quests !== 'object') R._quests = {};
      window.__bhGate = setInterval(() => { const RR = window._gameState.current.rpg; if (RR && RR._quests && !RR._quests.tut_1) RR._quests.tut_1 = true; }, 100);
      if (!R.shield) R.shield = (R.shieldStash || []).length ? R.shieldStash[0] : { name: 'Pine Shield', type: 'shield', gearBase: 'wood', tierMult: 1 };
      /* every "-N⚡" popup the page puts up, as it is put up */
      window.__bhSeen = [];
      const seen = new Set();
      window.__bhPoll = setInterval(() => {
        const list = (window._gameState.current.dmgNumbers || []);
        for (const d of list) {
          const m = /^-(\d+)⚡$/.exec(String(d && d.text));
          if (m && !seen.has(d)) { seen.add(d); window.__bhSeen.push(Number(m[1])); }
        }
      }, 60);
    });
    const caps = await H.readState(P, (S) => (S._serverCaps ? S._serverCaps.blockByHit : null));
    rec.ok(`1. the worker says caps.blockByHit (${caps}); the dev kit put the Pine Shield on (${kit && kit.shield})`, caps === 1, { caps, kit });

    const { WHEEL_SPAWNS } = await import(H.REPO + '/server/src/wheelspawns.js');
    const at = WHEEL_SPAWNS.ember.points[0];
    await H.glideTo(P, at[0], at[1] + 40);
    await P.page.waitForTimeout(3000);

    /* ── 2. level 1: the ordinary price ── */
    await H.devOp(wsPort, 'combat', me, { skill: 'all', level: 1 }).catch(() => null);
    await H.devOp(wsPort, 'vitals', me, { heal: true, stamina: 100000 }).catch(() => null);
    const st1 = await H.readState(P, (S) => Math.round((S.rpg && S.rpg.stamina) || 0));
    const low = await phase(P, HOLD_MS);
    rec.ok(`2. level 1: blocked swings cost an ordinary hit's price, above the floor (${low.join(', ') || 'none'})`,
      low.length >= 2 && low.every((n) => n > 2), { low, st1 });

    /* ── 3. level 40: the floor ── */
    await H.devOp(wsPort, 'combat', me, { skill: 'sword', level: 40 }).catch(() => null);
    await H.devOp(wsPort, 'vitals', me, { heal: true, stamina: 100000 }).catch(() => null);
    await P.page.waitForTimeout(1200);
    const high = await phase(P, HOLD_MS);
    rec.ok(`3. level 40, the same monsters: every blocked swing costs the floor, 2 (${high.join(', ') || 'none'})`,
      high.length >= 2 && high.every((n) => n === 2), { high });
    rec.ok('3b. ...and the weak hit is clearly less than the level-1 price', low.length > 0 && high.length > 0 && Math.min(...low) > Math.max(...high), { low, high });
    rec.ok('4. no page errors', errors.length === 0, errors.slice(0, 3));
  } finally {
    await P.page.evaluate(() => { clearInterval(window.__bhGate); clearInterval(window.__bhPoll); }).catch(() => {});
    await P.ctx.close().catch(() => {});
  }
}

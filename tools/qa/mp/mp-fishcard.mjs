/* ═══ v2.3.6958: A CATCH'S WEIGHT ON THE FISH CARD, ON A PHONE, IN THE WORLD (card OG part 37) ═══
 *
 * The owner, 2026-12-02: "the size / weight of the fish you catch is
 * announced upon catching in a little pop up message above character ...
 * Pop up messages have been pretty hit and miss because messages tend to
 * flash and fade so it's hard to read".  The worker weighs each fish at the
 * catch (server/src/fishlog.js _fishWeighAtCatch; fish-catch-weigh.test
 * holds the dice); the page shows it on the fish card, in the quest card's
 * form (ui/panels/FishCatchPop.jsx, game/fishCard.js).  This walks it with a
 * real worker, a phone in the world's BroTown:
 *
 *   1. the worker weighs at the catch (caps.fishcatchweigh);
 *   2. UPRIGHT (390 x 844): a minnow caught at a commons fish spot (the
 *      strike through the real channel, as mp-fishvariants); the first of
 *      its kind is a personal best: the BIG card, "New personal best",
 *      "Minnow · 0.xx kg" -- the weight the worker sent -- and "Your heaviest
 *      Minnow yet!", over the bro, inside the screen; still up 3 s on (it is
 *      there to be read);
 *   3. SIDEWAYS (844 x 390): the next catch's card -- the short line, or the
 *      big one if it was heavier -- inside the screen, clear of the bro (no
 *      room over his head under the HUD: just under his feet);
 *   4. a tap on the card puts it away;
 *   5. Inspect on a minnow caught so: "Each Minnow is weighed as you catch
 *      it", with the best (one weight a fish);
 *   6. no page errors.
 * Pictures: tools/qa/mp/out/fishcard-*.png.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const SIDE = { width: 844, height: 390 };
const STAND = [52, -43];   /* a fish spot's stand (mp-harvestbar) */

/* every harvest_credit the page receives (a watch on the socket, the
   platform's API: nothing in the game is replaced) */
const WATCH = () => {
  const Native = window.WebSocket;
  const seen = window.__fcSeen = [];
  const Wrapped = function (url, protocols) {
    const ws = protocols === undefined ? new Native(url) : new Native(url, protocols);
    ws.addEventListener('message', (ev) => {
      const d = ev.data;
      if (typeof d !== 'string' || d.indexOf('"harvest_credit"') < 0) return;
      try {
        const m = JSON.parse(d);
        for (const x of Array.isArray(m) ? m : [m]) if (x && x.type === 'harvest_credit' && seen.length < 50) seen.push(x.payload);
      } catch (e) { /* not ours to judge */ }
    });
    return ws;
  };
  Wrapped.prototype = Native.prototype;
  for (const k of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) Wrapped[k] = Native[k];
  window.WebSocket = Wrapped;
};

async function nearestSpot(P) {
  return P.page.evaluate(() => {
    const S = window._gameState.current, p = S.player;
    let best = null, d = Infinity;
    for (const n of S.gatherNodes || []) {
      if (n.nodeType !== 'fishSpot' || (n.gatherLvl || 1) !== 1) continue;
      const dd = Math.hypot(n.x - p.x, n.y - p.y);
      if (dd < d) { d = dd; best = { id: n.id, x: n.x, y: n.y }; }
    }
    return best;
  });
}

/* the card as drawn, and where the bro is on the screen */
const look = (P) => P.page.evaluate(() => {
  const layer = document.querySelector('[data-fish-card]');
  const card = layer && layer.querySelector('.bt-fishcard');
  const cb = card ? card.getBoundingClientRect() : null;
  const S = window._gameState && window._gameState.current;
  const cv = document.querySelector('canvas');
  const vb = cv ? cv.getBoundingClientRect() : null;
  /* the bro's feet on the screen (the harness's broScreenPoint way) */
  let bro = null;
  try {
    const cam = S && S.camera;
    const d = window.__btPlayerDrawn ? window.__btPlayerDrawn() : null;
    const wy = d ? d.footY : (S && S.player ? S.player.y : null);
    if (cam && vb && wy != null) bro = { y: Math.round(vb.top + (wy - cam.y) * (S._worldScaleY || 1)) };
  } catch (e) { bro = null; }
  return {
    kind: layer ? layer.getAttribute('data-fish-card') : null,
    text: card ? card.innerText.replace(/\s+/g, ' ').trim() : null,
    line: card ? ((card.querySelector('[data-fish-card-line]') || {}).textContent || '') : null,
    box: cb ? { l: Math.round(cb.left), t: Math.round(cb.top), w: Math.round(cb.width), h: Math.round(cb.height) } : null,
    vw: innerWidth, vh: innerHeight, bro,
    probe: window.__btFishCard ? window.__btFishCard.last : null,
  };
});

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const errs = [];
  const A = await H.newPlayer(browser, { name: 'Weigher', wsPort, webPort, viewport: PHONE, touch: true, dpr: 2, world: 'wheel', init: '(' + WATCH.toString() + ')();' });
  A.page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 200)));
  let stop = () => {};
  const shot = (name) => A.page.screenshot({ path: join(OUT, `fishcard-${name}.png`) }).catch(() => {});
  try {
    await H.enterWorld(A);
    const inW = await H.waitFor(A, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading, n: (S.gatherNodes || []).length }),
      (v) => v.zone === 'wheel' && !v.loading && v.n > 0, { timeout: 150000, label: 'into the world, its nodes in' }).catch(() => null);
    rec.ok('in the world\'s BroTown, its nodes in (guard)', !!inW, inW);
    if (!inW) return;
    stop = H.keepAlive(A);
    const me = await H.readState(A, (S) => S.myId);
    await H.grant(wsPort, me, 'item', { invKey: 'fishing_pole', count: 1 }).catch(() => {});
    await A.page.addStyleTag({ content: '.bt-quest-banner, .bt-quest-plate, [data-coach-card], [data-coach-ring], *:has(> [data-coach-dismiss]) { visibility: hidden !important; }' }).catch(() => {});

    /* ── 1 ── */
    const cap = await H.readState(A, (S) => !!(S._serverCaps && S._serverCaps.fishcatchweigh));
    rec.ok('1 the worker weighs at the catch (caps.fishcatchweigh)', cap === true, cap);

    const spot = await nearestSpot(A);
    rec.ok('2 (guard) a first-tier fish spot on the commons', !!spot, spot);
    if (!spot) return;
    await H.hopTo(A, spot.x + STAND[0], spot.y + STAND[1]);
    await A.page.waitForTimeout(800);
    await H.closeNpcDialogue(A).catch(() => {});

    /* one catch: a strike the worker takes as a recovery (one a RECOVER_MS),
       until a new harvest_credit with a fish comes */
    const catchOne = async () => {
      const n0 = await A.page.evaluate(() => (window.__fcSeen || []).filter((p) => p && p.fish).length);
      for (let i = 0; i < 5; i++) {
        await A.page.evaluate((id) => {
          const S = window._gameState.current;
          const n = (S.gatherNodes || []).find((x) => x.id === id);
          if (n) n.alive = true;
          S.channel.send({ type: 'node_strike', payload: { id, zone: 'wheel', accuracy: 'good' } });
        }, spot.id);
        const got = await H.waitFor(A, () => (window.__fcSeen || []).filter((p) => p && p.fish).length, (k) => k > n0, { timeout: 7000, label: 'a catch' }).catch(() => null);
        if (got) return A.page.evaluate(() => { const l = (window.__fcSeen || []).filter((p) => p && p.fish); return l[l.length - 1].fish; });
        await A.page.waitForTimeout(4000);
      }
      return null;
    };

    /* ── 2. upright ── */
    const f1 = await catchOne();
    rec.ok(`2a the worker sent the catch's weight: ${f1 && f1.key} ${f1 && f1.g} g, best ${f1 && f1.best}, nb ${f1 && f1.nb}`,
      !!f1 && /^fish_minnow/.test(f1.key) && f1.g > 0 && f1.best === f1.g && f1.nb === 1, f1);
    const up = await H.waitFor(A, () => { const e = document.querySelector('[data-fish-card]'); return e ? e.getAttribute('data-fish-card') : null; },
      (v) => !!v, { timeout: 8000, label: 'the card' }).catch(() => null);
    await A.page.waitForTimeout(400);
    await shot('upright-best');
    let L = await look(A);
    const kg = f1 ? ((f1.g / 1000) < 1 ? (f1.g / 1000).toFixed(2) : (f1.g / 1000).toFixed(1)) + ' kg' : '?';
    rec.ok(`2b the first minnow is a best: the big card "${L.text}"`, up === 'best' && /New personal best/i.test(L.text || '')
      && (L.line || '').indexOf(kg) >= 0 && /Minnow/.test(L.line || '') && /Your heaviest Minnow yet!/.test(L.text || ''), L);
    rec.ok(`2c ...inside the screen (${JSON.stringify(L.box)})`, !!L.box && L.box.l >= 8 && L.box.l + L.box.w <= L.vw - 8 && L.box.t > 40 && L.box.t + L.box.h < L.vh, L.box);
    rec.ok(`2d ...over the bro (the card's bottom ${L.box && L.box.t + L.box.h}, the bro at ${L.bro && L.bro.y})`, !!L.box && (!L.bro || L.box.t + L.box.h < L.bro.y), { box: L.box, bro: L.bro });
    rec.ok(`2e ...for 8 s (the probe: ${L.probe && L.probe.ms} ms)`, !!L.probe && L.probe.big === true && L.probe.ms === 8000, L.probe);
    await A.page.waitForTimeout(3000);
    L = await look(A);
    rec.ok('2f still up 3 s on: there to be read', L.kind === 'best', L.kind);

    /* ── 3. sideways ── */
    await A.page.evaluate(() => { const c = document.querySelector('.bt-fishcard'); if (c) c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
    await A.page.setViewportSize(SIDE);
    await A.page.waitForTimeout(1500);
    /* a strike with no gesture's start is paid once a player every 10
       minutes (gathering.js HARVEST_PROOF.RECOVER_MS): the gesture itself is
       mp-harvestbar's, so the proof is put aside for this one catch */
    await H.liveFlag(wsPort, 'harvestproof', false).catch(() => {});
    const f2 = await catchOne();
    await H.liveFlag(wsPort, 'harvestproof', null).catch(() => {});
    const up2 = await H.waitFor(A, () => { const e = document.querySelector('[data-fish-card]'); return e ? e.getAttribute('data-fish-card') : null; },
      (v) => !!v, { timeout: 8000, label: 'the sideways card' }).catch(() => null);
    await A.page.waitForTimeout(400);
    await shot('sideways');
    L = await look(A);
    const kg2 = f2 ? ((f2.g / 1000) < 1 ? (f2.g / 1000).toFixed(2) : (f2.g / 1000).toFixed(1)) + ' kg' : '?';
    rec.ok(`3a sideways, the next catch's card (${up2}): "${L.text}"`, !!f2 && f2.g > 0 && (up2 === (f2.nb ? 'best' : 'catch')) && (L.line || '').indexOf(kg2) >= 0, { f2, L });
    rec.ok(`3b ...inside the screen (${JSON.stringify(L.box)})`, !!L.box && L.box.l >= 8 && L.box.l + L.box.w <= L.vw - 8 && L.box.t >= 0 && L.box.t + L.box.h <= L.vh, L.box);
    /* sideways the HUD leaves no room over his head: the card goes just under
       his feet (fishCard.js fishCardPlace), clear of him either way */
    rec.ok(`3c ...clear of the bro: over his head or under his feet (the card ${L.box && L.box.t}-${L.box && L.box.t + L.box.h}, his feet at ${L.bro && L.bro.y})`,
      !!L.box && (!L.bro || L.box.t >= L.bro.y || L.box.t + L.box.h < L.bro.y - 40), { box: L.box, bro: L.bro });

    /* ── 4. a tap puts it away ── */
    const box = L.box;
    if (box) await A.page.touchscreen.tap(box.l + box.w / 2, box.t + box.h / 2).catch(() => {});
    const gone = await H.waitFor(A, () => !document.querySelector('[data-fish-card]'), (v) => v === true, { timeout: 4000, label: 'tapped away' }).catch(() => null);
    rec.ok('4 a tap on the card puts it away', !!gone);

    /* ── 5. one weight a fish ── */
    await A.page.setViewportSize(PHONE);
    await A.page.waitForTimeout(800);
    await A.page.evaluate(() => { const S = window._gameState.current; S.channel.send({ type: 'fish_inspect', payload: { key: 'fish_minnow' } }); });
    const w = await H.waitFor(A, () => (window.__btFishWeigh && window.__btFishWeigh.last) || null, (v) => !!v && v.key === 'fish_minnow', { timeout: 8000, label: 'the weigh-in' }).catch(() => null);
    rec.ok(`5 Inspect on a minnow caught so: "${w && w.words}"`, !!w && w.none === true && w.atCatch === 1 && /^Each Minnow is weighed as you catch it\. Your best: /.test(w.words || ''), w);

    /* ── 6 ── */
    rec.ok(`6 no page errors (${errs.length})`, errs.length === 0, errs.slice(0, 3));
  } finally {
    stop();
    await H.liveFlag(wsPort, 'harvestproof', null).catch(() => {});
    await A.ctx.close().catch(() => {});
  }
}

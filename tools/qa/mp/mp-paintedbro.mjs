/* ═══ v2.3.7087: THE PAINTED BRO, SEEN IN BROTOWN (card ART) ═══
 *
 * The owner, 2026-12-02, on the one-pose remake test: "Yes the digitally
 * painted version I liked and it passed"; asked whether to see it in the
 * game first: "See first".  `?paintedbro=1` draws the painted standing pose
 * (public/sprites/look/paintedbody/) in place of today's stand-south.  This
 * photographs it on an upright phone (390 x 844 at 3x) in the world's
 * BroTown, beside the same shots of today's bro: by day, the same instant
 * with no light, by night (the lever), recoloured (brown skin, blue
 * trousers, brown boots), and in iron plate and greaves (the kit lever, worn
 * from the bag: mp-litlook's kit).  Read off the probe: the painted sheet
 * swapped in (`__btLookPalette().paintedBro`), the body drawn from the
 * numbers.  This box draws in software, where lit stays flat unless asked
 * (TRAPS §225): every shot asks `?lit=1`.
 * Pictures: tools/qa/mp/out/paintedbro-{painted,today}-{day,unlit,night,colours,armour}{,-crop}.png
 * BT_QA_PAINTED_ONLY=painted|today takes one; BT_QA_PAINTED_PART=bare|colours|armour one part of it.
 */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';

const PHONE = { width: 390, height: 844 };
const WAYS = [
  { name: 'painted', query: 'lit=1&tod=day&paintedbro=1', painted: true },
  { name: 'today', query: 'lit=1&tod=day', painted: false },
];
const COLOURS = `try { localStorage.setItem('bt-skin', 'brown'); localStorage.setItem('bt-pants', 'blue'); localStorage.setItem('bt-shoes', 'brown');
  localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none'); } catch (e) {}`;
const BARE = `try { localStorage.setItem('bt-shirt', 'none'); localStorage.setItem('bt-gear-v3-shirt', 'none'); } catch (e) {}`;

/* mp-litlook's: the bro's place on screen (CSS px) */
const broOnScreen = (P) => P.page.evaluate(() => {
  const S = window._gameState && window._gameState.current;
  const c = window.__btCamSnap ? window.__btCamSnap() : null;
  const me = S && S.player ? { x: S.player.x, y: S.player.y } : null;
  const k = c && c.cx ? -c.rawX / c.cx : 0;
  const cv = document.querySelector('canvas');
  const b = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
  return { me, at: me && k > 0 ? { x: b.left + c.x + me.x * k, y: b.top + c.y + me.y * k, k } : null };
});
async function shot(P, OUT, name) {
  await P.page.screenshot({ path: join(OUT, 'paintedbro-' + name + '.png') });
  const w = await broOnScreen(P).catch(() => null);
  const at = w && w.at ? w.at : { x: 195, y: 420 };
  const clip = { x: Math.max(0, Math.round(at.x - 50)), y: Math.max(0, Math.round(at.y - 85)), width: 100, height: 110 };
  await P.page.screenshot({ path: join(OUT, 'paintedbro-' + name + '-crop.png'), clip });
}
const probe = (P) => P.page.evaluate(() => {
  const lp = window.__btLookPalette ? window.__btLookPalette() : null;
  const list = window.__btSelfSprites ? (window.__btSelfSprites() || []) : [];
  const sb = list.find((x) => x.name === '_spriteBody' || x.name === '_shadeRef');
  return { paintedBro: !!(lp && lp.paintedBro), sets: lp && lp.sets, lit: lp && lp.lit, body: sb ? { look: !!sb.look, url: sb.url } : null };
});
const hold = (P, h) => P.page.evaluate((x) => window.__btLitHold && window.__btLitHold(x), h);

async function enter(browser, wsPort, webPort, rec, name, query, init) {
  const P = await H.newPlayer(browser, { name: 'Pb' + name.replace(/[^a-z]/gi, '').slice(0, 10), wsPort, webPort, viewport: PHONE, touch: true, dpr: 3, world: 'wheel', query, init });
  await H.enterWorld(P);
  const ok = await H.waitFor(P, (S) => ({ zone: S.currentZone, loading: !!S._zoneLoading }), (v) => v.zone === 'wheel' && !v.loading,
    { timeout: 90000, label: 'into the world (' + name + ')' }).catch(() => null);
  rec.ok(name + ': in the world (guard)', !!ok, ok);
  if (!ok) {
    const st = await P.page.evaluate(() => { const S = window._gameState && window._gameState.current; return { zone: S && S.currentZone, loading: S && !!S._zoneLoading, text: (document.body.innerText || '').slice(0, 300) }; }).catch((e) => String(e));
    console.log('    ' + name + ' not in: ' + JSON.stringify(st) + '\n    ' + (P.logs || []).slice(-12).join('\n    '));
    return null;
  }
  /* a new character's welcome card, put away (it dims the screen over him: mp-townboard's skipTutorial) */
  for (let i = 0; i < 10; i++) {
    const hit = await P.page.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((q) => /Skip tutorial/.test(q.textContent || '')); if (b) { b.click(); return true; } return false; });
    if (hit) break;
    await P.page.waitForTimeout(300);
  }
  await P.page.waitForTimeout(6000);
  const here = await P.page.evaluate(() => { const t = document.body.innerText || ''; return { brotown: /BroTown/.test(t), oldTown: /(^|\n)Town(\n|$)/.test(t) }; });
  rec.ok(name + ': BroTown, not the old map', here.brotown && !here.oldTown, here);
  return P;
}

export async function run({ browser, wsPort, webPort, rec }) {
  const OUT = join(H.REPO, 'tools/qa/mp/out');
  mkdirSync(OUT, { recursive: true });
  const only = process.env.BT_QA_PAINTED_ONLY || '';
  const part = process.env.BT_QA_PAINTED_PART || '';
  const want = (p) => !part || part === p;
  for (const w of WAYS) {
    if (only && only !== w.name) continue;
    /* bare, by day, unlit, by night */
    let P = want('bare') ? await enter(browser, wsPort, webPort, rec, w.name, w.query, BARE) : null;
    if (P) try {
      const pr = await probe(P);
      console.log('    ' + w.name + ': ' + JSON.stringify(pr));
      if (w.painted) rec.ok(w.name + ': the painted standing sheet swapped in, the body drawn from the numbers', pr.paintedBro && !!(pr.body && pr.body.look), pr);
      else rec.ok(w.name + ': today\'s sheet, nothing swapped', !pr.paintedBro && !(pr.sets || []).includes('paintedbody'), pr);
      await shot(P, OUT, w.name + '-day');
      await hold(P, { sunK: 0, moonK: 0, lamps: [] }); await P.page.waitForTimeout(800);
      await shot(P, OUT, w.name + '-unlit');
      await hold(P, { sunK: 0, moonK: 1, lamps: [{ fx: 0.5, fy: 0.42, r: 260, a: 1 }] }); await P.page.waitForTimeout(800);
      await shot(P, OUT, w.name + '-night');
      await hold(P, null);
    } finally { await P.ctx.close().catch(() => {}); }
    /* recoloured */
    P = want('colours') ? await enter(browser, wsPort, webPort, rec, w.name + '-colours', w.query, COLOURS) : null;
    if (P) {
      try { await shot(P, OUT, w.name + '-colours'); } finally { await P.ctx.close().catch(() => {}); }
    }
    /* in iron plate and greaves (mp-litlook's kit: worn from the bag) */
    P = want('armour') ? await enter(browser, wsPort, webPort, rec, w.name + '-armour', w.query, BARE) : null;
    if (!P) continue;
    try {
      const myId = await H.readState(P, (S) => S.myId);
      await H.devOp(wsPort, 'kit', myId, { what: 'armor' }).catch(() => {});
      await P.page.waitForFunction(() => ((window._gameState.current.rpg || {}).armorStash || []).some((x) => x && x.mat === 'iron' && x.gid), null, { timeout: 15000, polling: 250 }).catch(() => null);
      const worn = await P.page.evaluate(() => {
        const S = window._gameState.current, R = S.rpg;
        const put = (stash, slot) => {
          if (R[slot]) { (R[stash] = R[stash] || []).push(R[slot]); R[slot] = null; }
          const i = (R[stash] || []).findIndex((x) => x && x.mat === 'iron' && x.gid);
          if (i < 0) return null;
          R[slot] = R[stash][i]; R[stash].splice(i, 1);
          return R[slot].gid;
        };
        const t = put('armorStash', 'armor'), l = put('legsStash', 'legsArmor');
        if (window.__btSyncArmorLayers) window.__btSyncArmorLayers(R);
        S.channel.send({ type: 'stats_update', payload: { armorRef: t, legsArmorRef: l } });
        return { t, l };
      });
      rec.ok(w.name + ': the plate worn (guard)', !!worn.t, worn);
      await P.page.waitForTimeout(6000);
      const pr = await probe(P);
      console.log('    ' + w.name + ' in armour: ' + JSON.stringify(pr));
      await shot(P, OUT, w.name + '-armour');
    } finally { await P.ctx.close().catch(() => {}); }
  }
}

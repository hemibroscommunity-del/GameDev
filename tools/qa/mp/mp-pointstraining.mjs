/* v2.3.7241: the default phone dashboard and a real local worker. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as H from './harness.mjs';
export const lane = 'full';

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Sunburn', wsPort, webPort, world: 'wheel',
    viewport: { width: 390, height: 844 }, touch: true, dpr: 1, lookDefault: true });
  const { page } = P;
  const out = join(H.REPO, 'tools/qa/out');
  mkdirSync(out, { recursive: true });
  const shot = name => page.screenshot({ path: join(out, 'points-' + name + '.png') });
  const wait = s => page.waitForFunction(sel => document.querySelector(sel)?.offsetWidth > 0, s, { timeout: 40000, polling: 120 });
  const tap = async s => {
    await wait(s);
    await page.evaluate(sel => {
      const e = document.querySelector(sel), b = e.getBoundingClientRect();
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      if (!e.contains(hit) || e.disabled) throw Error(sel + ' unavailable. Hit ' + hit?.outerHTML.slice(0, 150));
      if (e.dataset.nav) e.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
      else e.click();
    }, s);
  };
  const fits = async label => {
    const result = await page.evaluate(() => {
      const d = document.querySelector('[data-point-training]'), r = d.getBoundingClientRect();
      const bad = [...d.querySelectorAll('button,small,.pt-change')].filter(el => {
        const b = el.getBoundingClientRect();
        return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1 ||
          el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2;
      }).map(el => el.textContent);
      return { w: r.width, h: r.height, bad, bottom: r.bottom, height: innerHeight };
    });
    rec.ok(label + ' fits ' + result.w + ' × ' + result.h, !result.bad.length && result.bottom <= result.height + 1, result);
  };
  let stop;
  try {
    await H.enterWorld(P, 180000);
    await H.waitFor(P, S => S.currentZone === 'wheel' && !S._zoneLoading, Boolean, { timeout: 180000, label: 'BroTown' });
    stop = H.keepAlive(P);
    await H.unfoldBand(P);
    await wait('[data-points-nav]');
    const id = await H.readState(P, S => S.myId);
    await H.devOp(wsPort, 'combat', id, { skill: 'bow', level: 5, deal: true });
    await H.waitFor(P, S => S.rpg.prog3.freeBy.bow, n => n > 0, { timeout: 30000, label: 'Bow points' });
    await page.waitForTimeout(850);
    await shot('bag');
    rec.ok('the permanent shortcut carries the full balance', (await page.locator('[data-points-nav]').innerText()).includes('24'));
    const state = () => H.readState(P, S => ({ bow: S.rpg.prog3.freeBy.bow, hp: S.rpg.prog3.alloc.hp || 0,
      dmg: S.rpg.prog3.atk.bow.dmg || 0, active: S.rpg.activeSlot }));
    const before = await state();
    await tap('[data-points-nav]');
    await wait('[data-point-training]');
    await wait('[data-point-tab="bow"][aria-pressed=true]');
    await fits('all 13 stats');
    rec.ok('six weapon and seven Body cells', await page.locator('[data-prog3-row]').count() === 13);
    if (!(await page.locator('[data-points-demo]').count())) await tap('[data-point-demo-toggle]');
    await wait('[data-stat-demo="dmg"]');
    await page.waitForTimeout(1200);
    await shot('demo');
    await tap('[data-prog3-row="bow.dmg"]');
    await tap('[data-point-plus]');
    await tap('[data-prog3-row="shared.hp"]');
    await wait('[data-stat-demo="hp"]');
    await tap('[data-point-plus]');
    await tap('[data-point-plus]');
    await tap('[data-point-minus]');
    await wait('[data-stat-demo="hp"][data-sd-lanes="2"]');
    await tap('[data-pt-replay]');
    await shot('fight');
    await tap('[data-pt-hide]');
    await shot('draft');
    await tap('[data-point-confirm]');
    await wait('[data-pt-apply]');
    rec.ok('selection, preview and review spend nothing', JSON.stringify(before) === JSON.stringify(await state()));
    await shot('review');
    await tap('[data-pt-apply]');
    await H.waitFor(P, S => S.rpg.prog3.freeBy.bow, n => n === before.bow - 2, { timeout: 30000, label: 'applied' });
    const after = await state();
    rec.ok('exactly one Bow Power and one Body HP, no swap', after.dmg === before.dmg + 1 && after.hp === before.hp + 1
      && before.active === after.active && after.bow === before.bow - 2, { before, after });
    await tap('[data-bro-popup-close]');
    await tap('[data-onebro-chip="staff"]');
    await wait('[data-point-tab="staff"][aria-pressed=true]');
    rec.ok('Staff shortcut, remembered dismissal, no weapon cross-spend', !(await page.locator('[data-points-demo]').count())
      && await page.locator('[data-point-plus]').isDisabled());
    await tap('[data-point-rules]');
    await wait('[data-points-reset]');
    await shot('info');
    await tap('.pt-sub header button');
    await tap('[data-point-demo-toggle]');
    await wait('[data-points-demo]');
    await page.evaluate(() => { window._gameState.current.lastDamageTaken = Date.now(); });
    await page.waitForFunction(() => !document.querySelector('[data-points-demo]'), null, { timeout: 15000 });
    rec.ok('combat closes the demo and keeps the editor', await page.locator('[data-point-training]').count() === 1);
    await tap('[data-bro-popup-close]');
    /* The same event as a catch-up level, including the authoritative
       balances. It is the final test of spending. Nothing is applied here. */
    await page.evaluate(() => {
      const S = window._gameState.current;
      const p = S.rpg.prog3;
      S.lastDamageTaken = Date.now();
      window.__btWsEvent({ type: 'prog3_level', payload: { skill: 'staff', level: 2, charLevel: 5,
        pool: p.pool + 3, poolBy: { ...p.poolBy, staff: p.poolBy.staff + 3 }, free: p.free, freeBy: p.freeBy } });
    });
    await page.waitForTimeout(600);
    rec.ok('no level prompt over combat', !(await page.locator('[data-point-award]').count()));
    await wait('[data-point-award="staff"]');
    rec.ok('a catch-up level is weapon only', (await page.locator('[data-point-award]').textContent()).includes('+3 Staff only'));
    await tap('[data-point-award="staff"]');
    await wait('[data-point-tab="staff"][aria-pressed=true]');
    await shot('award');
    for (const [width, height] of [[320, 640], [430, 932], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(1400);
      /* Turning the phone sideways folds every open page (bandSideways). */
      if (width > height) await tap('[data-points-nav]');
      await wait('[data-point-training]');
      await fits(width + 'px');
      await shot(String(width));
      if (width > height) {
        await tap('[data-prog3-row="shared.hp"]');
        await tap('[data-point-demo-toggle]');
        await wait('[data-stat-demo="hp"]');
        await shot('side-demo');
        await tap('[data-pt-hide]');
      }
    }
  } catch (err) {
    console.log(String(err).slice(0, 900));
    await shot('error').catch(() => {});
    throw err;
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}

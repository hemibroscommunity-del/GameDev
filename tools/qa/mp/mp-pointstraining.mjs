/* v2.3.7242: the default phone dashboard and a real local worker. */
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
      const bad = [...d.querySelectorAll('button,small,.pt-change,.pt-read,.pt-info > span,.pt-info > img,[data-pts],.pt-result,.pt-phase')].filter(el => {
        const b = el.getBoundingClientRect();
        return b.left < r.left - 1 || b.right > r.right + 1 || b.top < r.top - 1 || b.bottom > r.bottom + 1 ||
          el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2;
      }).map(el => el.textContent);
      return { w: r.width, h: r.height, bad, bottom: r.bottom, height: innerHeight };
    });
    rec.ok(label + ' fits ' + result.w + ' × ' + result.h, !result.bad.length && result.bottom <= result.height + 1, result);
  };
  const geometry = () => page.evaluate(() => {
    const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return [x, y, width, height]; };
    const dock = document.querySelector('[data-point-training]');
    return JSON.stringify([dock, dock.querySelector('header'), dock.querySelector('footer'),
      dock.querySelector('[data-point-confirm]'), document.querySelector('[data-padhousing="shell"]')].filter(Boolean).map(box));
  });
  const body = '[data-point-tab="shared"]';
  const balances = async (label, usable, left) => {
    const tab = page.locator(body);
    const got = { body: await tab.locator('[data-body-available]').innerText(),
      total: await page.locator('[data-point-balance]').innerText(),
      icon: await tab.locator('img').isVisible(), caption: await tab.locator('small').innerText() };
    rec.ok(label, got.body === String(usable) && parseInt(got.total, 10) === left &&
      got.icon && got.caption === 'All weapons', got);
  };
  const compare = async (stat, label) => {
    const grid = await geometry();
    await tap('[data-point-demo-toggle]');
    await wait('[data-stat-demo="' + stat + '"]');
    await page.waitForTimeout(380);
    rec.ok(label + ' swaps only the stat tiles', await geometry() === grid &&
      await page.locator('[data-point-training] [data-points-demo]').count() === 1 &&
      await page.locator('[data-point-training] [data-prog3-row]').count() === 0);
    const playable = await page.locator('.pt-tracks[data-lanes="2"]').count();
    rec.ok(label + ' only offers Replay for a real comparison',
      await page.locator('[data-pt-replay]').count() === playable);
    await fits(label + ' demo');
    await tap('[data-pt-hide]');
    await wait('[data-prog3-row]');
    rec.ok(label + ' restores the same selection', await geometry() === grid &&
      await page.locator('[data-prog3-row$=".' + stat + '"][aria-pressed=true]').count() === 1);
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
    await fits('weapon grid');
    rec.ok('four tabs, six weapon cells, demo by request', await page.locator('[data-point-tab]').count() === 4
      && await page.locator('[data-prog3-row]').count() === 6 && !(await page.locator('[data-points-demo]').count()));
    rec.ok('a zero balance prints once', (await page.locator('[data-point-tab="staff"] .pt-wallet').textContent()) === '0');
    await balances('Body shows every usable Bow point while the total counts each once', 24, 24);
    await shot('weapon');
    await compare('dmg', 'Bow');
    await tap('[data-prog3-row="bow.dmg"]');
    await tap('[data-point-plus]');
    await tap(body);
    await fits('Body grid');
    rec.ok('seven Body stats and a guide', await page.locator('[data-prog3-row]').count() === 7 &&
      await page.locator('[data-point-rules]').count() === 1);
    await tap('[data-prog3-row="shared.def"]');
    await tap('[data-point-plus]');
    await shot('defense');
    await compare('def', 'Defense');
    await tap('[data-point-minus]');
    await tap('[data-prog3-row="shared.hp"]');
    await tap('[data-point-plus]');
    await tap('[data-point-plus]');
    await tap('[data-point-minus]');
    await tap('[data-point-demo-toggle]');
    await wait('[data-stat-demo="hp"][data-sd-lanes="2"]');
    await tap('[data-pt-replay]');
    await page.waitForTimeout(1250);
    await shot('fight');
    await tap('[data-pt-hide]');
    await tap('[data-point-tab="bow"]');
    await tap(body);
    await balances('Bow and Body each spent one point in the draft', 22, 22);
    rec.ok('tab changes preserve both the source and pending points',
      await page.locator('[data-prog3-row="shared.hp"][data-draft=true][aria-pressed=true]').count() === 1 &&
      (await page.locator('.pt-source').innerText()).includes('Bow') &&
      (await page.locator('[data-point-confirm]').innerText()).includes('2'));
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
    rec.ok('Staff shortcut, optional demo, no weapon cross-spend', !(await page.locator('[data-points-demo]').count())
      && await page.locator('[data-point-plus]').isDisabled());
    await tap(body);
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
      await tap(body);
      await tap('[data-prog3-row="shared.def"]');
      await tap('[data-point-plus]');
      await fits(width + 'px Body');
      await shot('body-' + width);
      await compare('def', width + 'px Defense');
      await tap('[data-point-demo-toggle]');
      await page.waitForTimeout(600);
      await shot('demo-' + width);
      await tap('[data-pt-hide]');
      await tap('[data-point-minus]');
      if (width === 320) {
        await tap('[data-prog3-row="shared.mana"]');
        await fits('small phone MP preview');
        await tap('[data-prog3-row="shared.dodge"]');
        await fits('small phone Dodge preview');
      }
      await tap('[data-point-tab="staff"]');
    }
    /* v2.3.7242: a character with one gold and three silver Staff points.
       Stage the last gold point on Body without sending an allocation. */
    await page.evaluate(() => {
      window.__btWsEvent({ type: 'prog3_allocated', payload: { stat: 'hp', pool: 3,
        poolBy: { sword: 0, bow: 0, staff: 3 }, free: 1, freeBy: { sword: 0, bow: 0, staff: 1 } } });
    });
    const split = '[data-point-tab="staff"] .pt-split';
    await wait(split);
    await tap(body);
    await tap('[data-prog3-row="shared.hp"]');
    await tap('[data-point-plus]');
    rec.ok('spending the last flex leaves three Staff-only points',
      (await page.locator(split + ' span').allTextContents()).join('/') === '3/✦0' &&
      await page.locator('[data-point-plus]').isDisabled());
    await balances('Body shows zero when only Staff can spend the balance', 0, 3);
    await tap('[data-point-minus]');
    await balances('Undo restores the point on Body and in the total', 1, 4);
    rec.ok('removing the draft restores the gold point',
      (await page.locator(split + ' span').allTextContents()).join('/') === '3/✦1');
  } catch (err) {
    console.log(String(err).slice(0, 900));
    await shot('error').catch(() => {});
    throw err;
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}

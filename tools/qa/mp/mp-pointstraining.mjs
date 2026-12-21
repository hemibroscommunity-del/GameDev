/* v2.3.6996: follow a new player from the category chooser to one stat,
   then preview, undo and save a draft against a real local worker. */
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
      const targets = 'button,h2,.pt-cell>span,.pt-lesson span,.pt-example,.pt-hint,.pt-source,[data-point-available],[data-pts],.pt-result,.pt-phase';
      const bad = [...d.querySelectorAll(targets)].filter(el => {
        const b = el.getBoundingClientRect();
        const bounds = el.parentElement.closest('button')?.getBoundingClientRect() || r;
        return b.left < bounds.left - 1 || b.right > bounds.right + 1 || b.top < bounds.top - 1 || b.bottom > bounds.bottom + 1 ||
          el.scrollWidth > el.clientWidth + 2 || (el.matches('button') && el.scrollHeight > el.clientHeight + 2);
      }).map(el => el.textContent);
      return { w: r.width, h: r.height, bad, bottom: r.bottom, height: innerHeight };
    });
    rec.ok(label + ' fits ' + result.w + ' × ' + result.h, !result.bad.length && result.bottom <= result.height + 1, result);
  };
  const geometry = () => page.evaluate(() => {
    const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return [x, y, width, height]; };
    const dock = document.querySelector('[data-point-training]');
    return JSON.stringify([dock, document.querySelector('[data-padhousing="shell"]')].filter(Boolean).map(box));
  });
  const dock = page.locator('[data-point-training]');
  const back = () => tap('[data-point-training] [data-esc]');
  const tab = key => '[data-point-tab="' + key + '"]';
  const row = key => '[data-prog3-row="' + key + '"]';
  const detail = key => '[data-point-detail="' + key + '"]';
  const edits = dock.locator('[data-point-plus],[data-point-minus],[data-point-confirm]');
  const choose = async key => {
    await tap('[data-point-choices] ' + tab(key));
    await wait('[data-point-stats="' + key + '"]');
  };
  const focus = async key => {
    await tap(row(key));
    await wait(detail(key));
  };
  const balances = async (label, usable, left) => {
    const got = await dock.locator('[data-point-balance]').evaluate(el => ({
      body: el.dataset.bodyAvailable, total: el.dataset.pointBalance,
      shown: el.querySelector('[data-point-available]')?.dataset.pointAvailable,
    }));
    rec.ok(label, got.body === String(usable) && got.total === String(left) && got.shown === String(usable), got);
  };
  const compare = async (key, label, screenshot) => {
    const grid = await geometry();
    await tap('[data-point-demo-toggle]');
    await wait('[data-stat-demo="' + key.split('.')[1] + '"]');
    await page.waitForTimeout(380);
    rec.ok(label + ' demo keeps the dashboard in place and hides spending', await geometry() === grid &&
      await dock.locator('[data-points-demo]').count() === 1 && !await edits.count());
    const playable = await page.locator('.pt-tracks[data-lanes="2"]').count();
    rec.ok(label + ' only offers Replay for a real comparison',
      await page.locator('[data-pt-replay]').count() === playable);
    await fits(label + ' demo');
    if (screenshot) await shot(screenshot);
    await tap('[data-pt-hide]');
    await wait(detail(key));
    rec.ok(label + ' restores the same detail', await geometry() === grid && await dock.locator(detail(key)).isVisible());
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
    await wait('[data-point-choices]');
    await fits('first visit');
    rec.ok('start with four choices and no stat or spending controls',
      await dock.locator('[data-point-choices] [data-point-tab]').count() === 4 &&
      !await dock.locator('[data-prog3-row],[data-point-detail],[data-points-demo]').count() && !await edits.count());
    rec.ok('Bow and Body can each use the same 24 points, counted once',
      await dock.locator('[data-point-balance="24"]').count() === 1 &&
      await dock.locator('[data-ready="true"][data-funds="24"]').count() === 2 &&
      await dock.locator(tab('bow') + '[data-funds="24"]').isVisible() &&
      await dock.locator(tab('shared') + '[data-funds="24"]').isVisible() &&
      await dock.locator(tab('staff') + '[data-ready="false"][data-funds="0"]').isVisible());
    await shot('choices');
    await choose('bow');
    await fits('weapon grid');
    rec.ok('six Bow stats, including Power, before any editing',
      await dock.locator('[data-prog3-row^="bow."]').count() === 6 && !await edits.count() &&
      (await dock.locator(row('bow.dmg')).innerText()).includes('Power'));
    await shot('weapon');
    await focus('bow.dmg');
    await fits('Power detail');
    rec.ok('Power gets its own explanation and a before/after example',
      (await dock.locator('.pt-lesson h2').innerText()) === 'Power' &&
      !!(await dock.locator('.pt-lesson span').innerText()).trim() &&
      await dock.locator('.pt-example b').count() === 2);
    await shot('power');
    await compare('bow.dmg', 'Bow');
    await tap('[data-point-plus]');
    await back();
    await wait(row('bow.dmg') + '[data-draft="true"]');
    await back();
    await wait(tab('bow') + '[data-planned="true"]');
    await choose('shared');
    await fits('Body grid');
    await balances('one Bow pick leaves 23 points for Body', 23, 23);
    rec.ok('seven Body stats including DEF, plus a guide', await dock.locator('[data-prog3-row^="shared."]').count() === 7 &&
      (await dock.locator(row('shared.def')).innerText()).includes('DEF') && await dock.locator('[data-point-rules]').count() === 1);
    await focus('shared.def');
    await tap('[data-point-plus]');
    await shot('defense');
    await compare('shared.def', 'DEF');
    await tap('[data-point-minus]');
    await back();
    await focus('shared.hp');
    await tap('[data-point-plus]');
    await tap('[data-point-plus]');
    await tap('[data-point-minus]');
    await tap('[data-point-demo-toggle]');
    await wait('[data-stat-demo="hp"][data-sd-lanes="2"]');
    await tap('[data-pt-replay]');
    await page.waitForTimeout(1250);
    await shot('fight');
    await tap('[data-pt-hide]');
    await back();
    await wait(row('shared.hp') + '[data-draft="true"]');
    await back();
    await wait('[data-point-choices]');
    rec.ok('the chooser remembers both picks', await dock.locator('[data-planned="true"]').count() === 2);
    await choose('shared');
    await focus('shared.hp');
    await balances('Bow and Body each spent one point in the draft', 22, 22);
    rec.ok('returning to HP preserves the source and pending points',
      (await page.locator('.pt-source').innerText()).includes('Bow') &&
      (await page.locator('[data-point-confirm]').innerText()).includes('2'));
    await shot('draft');
    await tap('[data-point-confirm]');
    await wait('[data-pt-apply]');
    rec.ok('review shows Power and HP before spending anything',
      await dock.locator('[data-point-review="bow.dmg"],[data-point-review="shared.hp"]').count() === 2 &&
      JSON.stringify(before) === JSON.stringify(await state()));
    await shot('review');
    await tap('[data-pt-apply]');
    await H.waitFor(P, S => S.rpg.prog3.freeBy.bow, n => n === before.bow - 2, { timeout: 30000, label: 'applied' });
    const after = await state();
    rec.ok('exactly one Bow Power and one Body HP, no swap', after.dmg === before.dmg + 1 && after.hp === before.hp + 1
      && before.active === after.active && after.bow === before.bow - 2, { before, after });
    await tap('[data-bro-popup-close="Build"]');
    await tap('[data-onebro-chip="staff"]');
    await wait('[data-point-stats="staff"]');
    rec.ok('Bro shortcut opens Staff stats directly', await dock.locator(tab('staff') + '[aria-pressed="true"]').isVisible());
    await focus('staff.dmg');
    rec.ok('empty Staff offers a demo without spending Bow points',
      await dock.locator('[data-point-available="0"]').isVisible() && await dock.locator('[data-point-demo-toggle]').isVisible() &&
      !await edits.count() && !await dock.locator('[data-points-demo]').count());
    await tap(tab('staff'));
    await choose('shared');
    await tap('[data-point-rules]');
    await wait('[data-points-reset]');
    await shot('info');
    await back();
    await focus('shared.hp');
    await tap('[data-point-demo-toggle]');
    await wait('[data-points-demo]');
    await page.evaluate(() => { window._gameState.current.lastDamageTaken = Date.now(); });
    await page.waitForFunction(() => !document.querySelector('[data-points-demo]'), null, { timeout: 15000 });
    rec.ok('combat closes the demo and keeps HP detail', await dock.locator(detail('shared.hp')).isVisible());
    await tap('[data-bro-popup-close="Build"]');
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
    await wait('[data-point-stats="staff"]');
    rec.ok('the award opens the earning weapon directly', await dock.locator('[data-point-available="3"]').isVisible());
    await shot('award');
    for (const [width, height] of [[320, 640], [430, 932], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(1400);
      /* Turning the phone sideways folds every open page (bandSideways). */
      if (width > height) {
        await tap('[data-points-nav]');
        await choose('staff');
      }
      await wait('[data-point-stats="staff"]');
      await fits(width + 'px');
      await shot(String(width));
      await back();
      await wait('[data-point-choices]');
      await fits(width + 'px choices');
      await choose('shared');
      await fits(width + 'px Body stats');
      await focus('shared.def');
      await tap('[data-point-plus]');
      await fits(width + 'px DEF detail');
      await shot('body-' + width);
      await compare('shared.def', width + 'px DEF', 'demo-' + width);
      await tap('[data-point-minus]');
      await back();
      if (width === 320) {
        await focus('shared.mana');
        await fits('small phone MP preview');
        await back();
        await focus('shared.dodge');
        await fits('small phone Dodge preview');
        await back();
      }
      await back();
      await choose('staff');
    }
    /* Three points are Staff-only. Body can use just the fourth point. */
    await page.evaluate(() => {
      window.__btWsEvent({ type: 'prog3_allocated', payload: { stat: 'hp', pool: 3,
        poolBy: { sword: 0, bow: 0, staff: 3 }, free: 1, freeBy: { sword: 0, bow: 0, staff: 1 } } });
    });
    await wait('[data-point-balance="4"][data-body-available="1"]');
    await back();
    await choose('shared');
    await focus('shared.hp');
    await tap('[data-point-plus]');
    await balances('Body shows zero when only Staff can spend the balance', 0, 3);
    rec.ok('no more Body picks, Undo is still available',
      !await dock.locator('[data-point-plus]').count() && await dock.locator('[data-point-minus]').isVisible());
    await tap(tab('shared'));
    await wait('[data-point-choices]');
    rec.ok('only Staff can spend the remaining three points',
      await dock.locator(tab('staff') + '[data-funds="3"]').isVisible() &&
      await dock.locator('[data-point-tab][data-ready="true"]').count() === 1);
    await choose('shared');
    await focus('shared.hp');
    await tap('[data-point-minus]');
    await balances('Undo restores the point on Body and in the total', 1, 4);
    await tap(tab('shared'));
    await wait('[data-point-choices]');
    rec.ok('Staff can use the restored point too', await dock.locator(tab('staff') + '[data-funds="4"]').isVisible());
  } catch (err) {
    console.log(String(err).slice(0, 900));
    await shot('error').catch(() => {});
    throw err;
  } finally {
    if (stop) stop();
    await P.ctx.close();
  }
}

/* v2.3.6699: active pet's equipped door, actual owner-name echo and label. */
import * as H from './harness.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const lane = 'full';
export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Petnamesbro', wsPort, webPort, viewport: { width: 390, height: 844 }, touch: true, dpr: 2, world: 'wheel', lookDefault: true });
  const errors = [];
  P.page.on('pageerror', (e) => errors.push(String(e.message || e)));
  const wait = (fn, pred, label) => H.waitFor(P, fn, pred, { timeout: 12000, label }).catch(() => null);
  const click = (s) => P.page.locator(s).first().click({ timeout: 12000 });
  const drawn = () => P.page.evaluate(() => window._pixiRenderer.petDrawn());
  try {
    await H.enterWorld(P);
    const ready = await H.waitFor(P, (S) => S.currentZone === 'wheel' && !S._zoneLoading && !!S._petBook, (v) => v === true, { timeout: 90000, label: 'real world' }).catch(() => null);
    rec.ok('entered BroTown', ready === true, ready);
    if (!ready) return;
    const me = await H.readState(P, (S) => S.myId);
    await H.devOp(wsPort, 'trapping', me, { level: 30, pet: { home: 'frost', level: 20 } });
    const id = await wait((S) => S._petBook?.active, Boolean, 'pet active');
    rec.ok('real worker provided active owned pet', !!id, id);
    if (!id) return;
    const out = join(H.REPO, 'tools/qa/mp/out'); mkdirSync(out, { recursive: true });
    const petbar = P.page.locator('[data-onebro-pet]').first();
    if (!(await petbar.isVisible().catch(() => false))) await H.dashOpen(P, 'dashboard');
    await P.page.screenshot({path: join(out, 'petnames-equipped.png')});
    rec.ok('equipped pet bar rendered', await petbar.isVisible().catch(() => false), await P.page.evaluate(() => [...document.querySelectorAll('[data-nav],[data-onebro-pet],[data-dash-frame]')].map((e) => [e.outerHTML.slice(0,160)])));
    await petbar.click({ timeout: 12000 });
    await P.page.waitForSelector('[data-pets-panel]', { timeout: 12000 });
    const rename = `[data-pet-rename="${id}"]`;
    const r = await P.page.locator(rename).boundingBox();
    rec.ok('equipped pet bar opens Pets and visible Rename', !!r && r.width >= 44 && r.height >= 44, r);
    await click(rename);
    await P.page.fill(`[data-pet-name-input="${id}"]`, 'Sleet');
    await click(`[data-pet-name-save="${id}"]`);
    const n = await wait((S) => S._petBook?.list.find((p) => p.id === S._petBook.active)?.name, (v) => v === 'Sleet', 'name echo');
    await P.page.waitForTimeout(700);
    const d = await drawn();
    rec.ok('Sleet saved by worker and label actually 22px', n === 'Sleet' && d?.name === 'Sleet' && d.nameFontSize === 22, d);
    await P.page.screenshot({ path: join(out, 'petnames-renamed.png') });
    await click(rename);
    await P.page.fill(`[data-pet-name-input="${id}"]`, '');
    const button = P.page.locator(`[data-pet-name-save="${id}"]`);
    rec.ok('cleared input says Reset name', /Reset name/.test(await button.innerText()));
    await button.click();
    const reset = await wait((S) => S._petBook?.list.find((p) => p.id === S._petBook.active)?.name === null, (v) => v === true, 'reset echo');
    await P.page.waitForTimeout(700);
    const final = await drawn();
    rec.ok('worker cleared nickname and kind label returned', reset === true && /Snowling/.test(final?.name || ''), final);
    rec.ok('no page errors', errors.length === 0, errors);
  } finally { await P.ctx.close().catch(() => {}); }
}

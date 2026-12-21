/* v2.3.7172: first visit, before any trait changes. Hold the creator's
   lazy chunk back so the parent mounts without the portrait canvas.
   The roster is local test data. No key is submitted or account changed. */
import * as H from './harness.mjs';
export const lane = 'full';

export async function run({ browser, wsPort, webPort, rec }) {
  const P = await H.newPlayer(browser, { name: 'Welcome', world: 'wheel', wsPort, webPort,
    viewport: { width: 430, height: 932 }, touch: true, dpr: 2,
    query: 'login=1&noresume=1&menus3=1', lookDefault: true });
  const page = P.page;
  const tut = (name) => page.locator('[data-tut="' + name + '"]');
  const back = () => tut('char-back').tap();
  try {
    await tut('login-create').waitFor();
    await H.uncoverDoor(page);
    const art = () => page.evaluate(() => performance.getEntriesByType('resource')
      .map(e => new URL(e.name).pathname).filter(p => p.startsWith('/ui/welcome/')));
    const first = await art();
    rec.ok('one phone painting, no background movie or creator art at login',
      first.filter(p => /realms-phone/.test(p)).length === 1 &&
      !first.some(p => /realms-(square|wide)|market-workshop|\.mp4$/.test(p)), first);
    await page.waitForSelector('.bt-login-modal .bt-run-scene[data-ready="1"]');
    const sample = () => page.evaluate(() => {
      const el=document.querySelector('.bt-login-modal .bt-run-scene');
      const g=el.getContext('2d');
      return [[.06,.49],[.5,.57],[.85,.66]].map(([x,y])=>{
        const rgba=g.getImageData(el.width*x,el.height*y,32,32).data;
        return rgba.reduce((v,n)=>(v*31+n)>>>0,0);
      });
    });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const start = await sample();
    await page.waitForTimeout(370);
    const later=await sample();
    rec.ok('sky, runner and road move without the light paths',
      later.every((v,i)=>v!==start[i]) && !await page.locator('.bt-login-modal svg path').count(), { start,later });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(130);
    const still=await sample();
    await page.waitForTimeout(300);
    rec.ok('reduced motion holds one frame and both doors still work',
      (await sample()).every((v,i)=>v===still[i]) && await tut('login-key').isEnabled() && await tut('login-create').isEnabled());
    await page.emulateMedia({ reducedMotion: null });
    await page.route('**/NameModal-*.js*', async route => {
      await new Promise(resolve => setTimeout(resolve, 350));
      await route.continue();
    });
    const painted = () => page.waitForFunction(() => {
      const c = document.querySelector('.bt-cc-stage canvas');
      if (!c?.width || !c.height) return false;
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] >= 128 && ++opaque > 300) return true;
      }
      return false;
    }, null, { timeout: 12000, polling: 150 }).then(() => true, () => false);
    const title = await page.locator('.bt-login-modal .bt-run-scene').elementHandle();
    await tut('login-create').tap();
    rec.ok('the first character is visible before touching any trait', await painted());
    rec.ok('leaving the title releases its backing buffer', await title.evaluate(c => !c.width && !c.height));
    await title.dispose();
    /* v2.3.7429: a fresh device starts painted. Switch on the creator
       itself, then confirm the same preference in the saved roster. */
    const style = (id) => page.locator('[data-bro-style="' + id + '"]');
    const selected = (id) => style(id).getAttribute('aria-pressed').then(v => v === 'true');
    rec.ok('the Trait Picker opens in Default', await selected('default'));
    const original = await page.locator('.bt-cc-stage canvas').evaluate(c => c.toDataURL());
    await style('classic').tap();
    const switched = await page.waitForFunction(src => {
      const c = document.querySelector('.bt-cc-stage canvas');
      return c && c.toDataURL() !== src;
    }, original, { timeout: 12000, polling: 150 }).then(() => true, () => false);
    rec.ok('Classic redraws the character immediately', switched && await selected('classic') && await painted());
    await page.locator('[data-appearance="shirt"]').tap();
    await page.locator('.bt-cc-strip button').nth(1).tap();
    await page.locator('.bt-cc-colors-row button').first().tap();
    const shirt = () => page.evaluate(() => [localStorage.getItem('bt-shirt'), localStorage.getItem('bt-shirtcolor')]);
    const picked = await shirt();
    await style('default').tap();
    rec.ok('Default keeps the Shirt tab, garment and dye', picked.every(v => v && v !== 'none' && v !== 'default')
      && (await shirt()).join() === picked.join() && await page.locator('[data-appearance="shirt"][aria-selected=true]').count() === 1);
    await style('classic').tap();
    await tut('cc-randomize').tap();
    rec.ok('a character is still drawn after randomizing', await painted());
    await page.locator('.bt-cc-back').tap();
    await tut('login-key').tap();
    await tut('char-usekey').waitFor();
    rec.ok('an empty device offers a key without any placeholder characters', await tut('char-row').count() === 0);
    await back();
    await page.evaluate(() => {
      const list = Array.from({ length: 10 }, (_, i) => ({
        name: 'Traveler' + i, phrase: 'welcome-offline-fixture-' + i, level: i + 1,
        at: Date.now(), looked: 2, look: { sk: 'default', hr: 'none' },
      }));
      localStorage.setItem('bt_chars', JSON.stringify({ v: 1, list }));
    });
    await tut('login-key').tap();
    await tut('char-row').last().waitFor();
    rec.ok('Choose Your Bro remembers Classic', await selected('classic'));
    await style('default').tap();
    rec.ok('returning to Default keeps all ten characters', await selected('default') && await tut('char-row').count() === 10);
    for (const [width, height] of [[430, 932], [568, 320]]) {
      await page.setViewportSize({ width, height });
      const last = tut('char-menu').last();
      await last.scrollIntoViewIfNeeded();
      const checks = await page.evaluate(() => {
        const box = el => el.getBoundingClientRect();
        const rows = [...document.querySelectorAll('[data-tut=char-row]')];
        const list = document.querySelector('.bt-picker-list');
        const separate = rows.every(el => {
          const more = box(el.nextElementSibling);
          return box(el).right <= more.left && more.width >= 44 && more.height >= 44;
        });
        const inView = el => box(el).top >= 0 && box(el).bottom <= innerHeight + 0.5;
        return {
          full: rows.length === 10 && rows[0].dataset.charLevel === '10',
          scrolled: list.scrollTop > 0 && box(rows.at(-1)).bottom <= box(list).bottom + 1,
          separate, key: inView(document.querySelector('[data-tut=char-usekey]')),
          back: inView(document.querySelector('[data-tut=char-back]')),
        };
      });
      rec.ok(width + 'px: separate options, list scrolls, key and Back stay in reach',
        Object.values(checks).every(Boolean), checks);
      await last.tap();
      await tut('char-menu-delete').tap();
      rec.ok(width + 'px: removal needs confirmation', await tut('char-confirm-go').isDisabled());
      await tut('char-confirm-cancel').tap();
      await tut('char-menu-cancel').tap();
    }
    await tut('char-usekey').tap();
    await page.locator('.bt-picker-key input').waitFor();
    await back();
    await tut('login-key').waitFor();
    rec.ok('back from Login Key leaves all ten characters in place',
      await page.evaluate(() => JSON.parse(localStorage.getItem('bt_chars')).list.length === 10));
  } finally {
    await P.ctx.close();
  }
}
